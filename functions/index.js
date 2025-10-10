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
exports.searchUsersV2 = functions.https.onCall(async (data, context) => {
    // 1. Verificação de autenticação (o SDK onCall faz isso por nós)
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'A função deve ser chamada por um utilizador autenticado.');
    }

    const { organizationId, searchTerm } = data;
    const currentUserUid = context.auth.uid;

    // 2. Validação de parâmetros
    if (!organizationId || !searchTerm) {
        console.error('Parâmetros em falta na chamada da função.', { organizationId, searchTerm });
        throw new functions.https.HttpsError('invalid-argument', 'organizationId e searchTerm são obrigatórios.');
    }

    const normalizedSearch = normalizeText(searchTerm);
    const searchIndexRef = admin.database().ref(`/search_index/${organizationId}`);

    try {
        console.log(`Busca iniciada. ORG: ${organizationId}, Termo: ${searchTerm}`);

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
                // **CORREÇÃO**: Adiciona verificação para campos potencialmente nulos.
                const nameNormalized = userData.name_normalized || '';
                const emailNormalized = userData.email_normalized || '';

                if (userId !== currentUserUid && (nameNormalized.includes(normalizedSearch) || emailNormalized.includes(normalizedSearch))) {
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

        // Retorna um array de resultados
        console.log(`Busca concluída. Encontrados ${Object.values(results).length} resultados.`);
        return Object.values(results);

    } catch (error) {
        console.error('Erro ao buscar usuários na função:', error);
        throw new functions.https.HttpsError('internal', 'Erro interno do servidor ao buscar usuários.');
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
