// Cloud Function para limpeza de mensagens antigas do Firebase Realtime Database (RTDB).
// Esta função visa a conservação do limite gratuito de 1 GB de armazenamento e a melhoria de performance.
// Ela deve ser implantada no seu projeto Firebase (ex: firebase deploy --only functions).

const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Inicializa o Admin SDK para interagir com o RTDB de forma segura.
if (!admin.apps.length) {
    admin.initializeApp();
}

/**
 * Normaliza uma string para busca, convertendo para minúsculas e removendo acentos.
 * @param {string} text O texto a ser normalizado.
 * @returns {string} O texto normalizado.
 */
const normalizeText = (text) => {
    if (!text) return '';
    return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

/**
 * Cloud Function acionada por HTTPS para buscar usuários.
 * Implementa busca por prefixo no RTDB e filtro de substring em memória.
 */
exports.searchUsersV2 = functions.https.onRequest(async (req, res) => {
    // 1. Definição do CORS para permitir pedidos de qualquer origem.
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type');

    // 2. Lógica para lidar com pre-flight requests (OPTIONS) do browser.
    // O browser envia um pedido OPTIONS antes do POST para verificar as permissões de CORS.
    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    // 3. A lógica de busca real continua aqui, para pedidos que não são OPTIONS.
    if (req.method !== 'POST') {
        return res.status(405).send('Method Not Allowed');
    }

    const { organizationId, searchTerm, currentUserUid } = req.body;

    if (!organizationId || !searchTerm) {
        return res.status(400).send('organizationId e searchTerm são obrigatórios.');
    }

    const normalizedSearch = normalizeText(searchTerm);
    const searchIndexRef = admin.database().ref(`/search_index/${organizationId}`);

    try {
        // Consulta por nome normalizado (busca por prefixo)
        const nameQuery = searchIndexRef.orderByChild('name_normalized').startAt(normalizedSearch).endAt(normalizedSearch + '\uf8ff').once('value');
        // Consulta por email normalizado (busca por prefixo)
        const emailQuery = searchIndexRef.orderByChild('email_normalized').startAt(normalizedSearch).endAt(normalizedSearch + '\uf8ff').once('value');

        const [nameSnapshot, emailSnapshot] = await Promise.all([nameQuery, emailQuery]);

        const results = {};

        // Função para processar os snapshots e aplicar o filtro de substring
        const processSnapshot = (snapshot) => {
            snapshot.forEach(childSnapshot => {
                const userId = childSnapshot.key;
                const userData = childSnapshot.val();

                // Garante que o utilizador atual não apareça nos resultados
                // e aplica o filtro de substring para maior precisão.
                if (userId !== currentUserUid && (userData.name_normalized.includes(normalizedSearch) || userData.email_normalized.includes(normalizedSearch))) {
                    results[userId] = {
                        uid: userId,
                        displayName: userData.displayName,
                        email: userData.email,
                        photoURL: userData.photoURL || ''
                    };
                }
            });
        };

        processSnapshot(nameSnapshot);
        processSnapshot(emailSnapshot);

        res.status(200).json(Object.values(results));
    } catch (error) {
        console.error('Erro ao buscar usuários:', error);
        res.status(500).send('Erro interno do servidor ao buscar usuários.');
    }
});


/**
 * Cloud Function acionada por gatilhos do RTDB para sincronizar o índice de busca.
 * Mantém o nó /search_index atualizado quando um usuário é criado ou modificado.
 */
exports.syncUserIndex = functions.database.ref('/users/{userId}')
    .onWrite(async (change, context) => {
        const { userId } = context.params;
        const afterData = change.after.val();

        // Se o usuário foi excluído, remove do índice
        if (!afterData) {
            console.log(`Usuário ${userId} excluído. Removendo do índice.`);
            // A exclusão do índice requer o organizationId, que pode não estar disponível aqui.
            // Para uma solução completa, seria necessário um mecanismo para buscar o ID da organização antes da exclusão.
            // Por simplicidade, o foco é na criação e atualização.
            return null;
        }

        const { displayName, email, organizationId, photoURL } = afterData;
        if (!organizationId) {
            console.log(`Usuário ${userId} não possui organizationId. Índice não será criado.`);
            return null;
        }
        
        const searchIndexRef = admin.database().ref(`/search_index/${organizationId}/${userId}`);

        const indexData = {
            name_normalized: normalizeText(displayName),
            email_normalized: normalizeText(email),
            displayName: displayName,
            email: email,
            photoURL: photoURL || ''
        };

        console.log(`Sincronizando índice para usuário ${userId} na organização ${organizationId}`);
        return searchIndexRef.set(indexData);
    });



/**
 * Função agendada para limpar mensagens no RTDB com mais de 7 dias de idade.
 */
exports.cleanupOldMessages = functions.pubsub.schedule('0 1 * * *') // Executa diariamente à 1:00 AM
    .timeZone('America/Sao_Paulo') // Define o fuso horário para consistência
    .onRun(async (context) => {
        
        console.log('--- Iniciando rotina de limpeza de mensagens (7 dias) ---');

        const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
        
        const db = admin.database();
        const chatsRef = db.ref('chats');

        try {
            const channelsSnapshot = await chatsRef.once('value');
            if (!channelsSnapshot.exists()) {
                console.log('Nenhum canal de chat encontrado. Finalizando limpeza.');
                return null;
            }

            const channels = channelsSnapshot.val();
            const cleanupPromises = [];
            
            for (const channelId in channels) {
                if (channels.hasOwnProperty(channelId)) {
                    const messagesRef = db.ref(`chats/${channelId}/messages`);
                    
                    const oldMessagesQuery = messagesRef
                        .orderByChild('timestamp')
                        .endAt(sevenDaysAgo);

                    const oldMessagesSnapshot = await oldMessagesQuery.once('value');

                    if (oldMessagesSnapshot.exists()) {
                        const updates = {};
                        oldMessagesSnapshot.forEach(childSnapshot => {
                            updates[childSnapshot.key] = null; 
                        });

                        cleanupPromises.push(messagesRef.update(updates)
                            .then(() => {
                                console.log(`[SUCESSO] Deletadas ${oldMessagesSnapshot.numChildren()} mensagens antigas no canal: ${channelId}`);
                            })
                            .catch(error => {
                                console.error(`[ERRO] Falha ao limpar o canal ${channelId}:`, error);
                            })
                        );
                    }
                }
            }

            await Promise.all(cleanupPromises);
            
            console.log('--- Limpeza de mensagens concluída com sucesso. ---');
            return null;

        } catch (error) {
            console.error('Erro geral durante a execução da função de limpeza agendada:', error);
            return null;
        }
    });
