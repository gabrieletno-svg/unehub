
const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Garante que a inicialização do Firebase Admin SDK ocorra apenas uma vez.
if (!admin.apps.length) {
    admin.initializeApp();
}

const normalizeText = (text) => {
    if (!text) return '';
    return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

exports.searchUsersV2 = functions.https.onCall(async (data, context) => {
    // 1. Validação de Autenticação
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'A função deve ser chamada por um utilizador autenticado.');
    }

    const { searchTerm } = data;
    const currentUserUid = context.auth.uid;

    // 2. Validação Rígida de Parâmetros de Entrada
    if (typeof searchTerm !== 'string' || !searchTerm.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'O parâmetro searchTerm é obrigatório e deve ser uma string.');
    }

    // 3. Bloco try...catch para toda a lógica de acesso ao banco de dados
    try {
        const userRecord = await admin.firestore().collection('users').doc(currentUserUid).get();
        if (!userRecord.exists) {
             throw new functions.https.HttpsError('failed-precondition', 'O registo do utilizador não foi encontrado no Firestore.');
        }
        const userData = userRecord.data();
        const organizationId = userData?.organizationId;

        if (!organizationId) {
            throw new functions.https.HttpsError('failed-precondition', 'O utilizador não pertence a uma organização.');
        }

        const normalizedSearch = normalizeText(searchTerm);
        const searchIndexRef = admin.database().ref(`/search_index/${organizationId}`);

        console.log(`Busca iniciada. ORG: ${organizationId}, Termo: ${searchTerm}`);

        // Otimização: Combina as duas buscas em uma lógica mais simples.
        const nameQuery = searchIndexRef.orderByChild('name_normalized').startAt(normalizedSearch).endAt(normalizedSearch + '\uf8ff').once('value');
        const emailQuery = searchIndexRef.orderByChild('email_normalized').startAt(normalizedSearch).endAt(normalizedSearch + '\uf8ff').once('value');

        const [nameSnapshot, emailSnapshot] = await Promise.all([nameQuery, emailQuery]);

        const results = {};
        
        const processSnapshot = (snapshot) => {
            snapshot.forEach(childSnapshot => {
                const userId = childSnapshot.key;
                // Previne crash se o snapshot ou seus dados forem nulos
                if (!userId || userId === currentUserUid) return;

                const snapData = childSnapshot.val();

                // Robustez: Usa optional chaining e fallbacks para evitar erros com dados nulos ou malformados.
                const nameNormalized = snapData?.name_normalized || '';
                const emailNormalized = snapData?.email_normalized || '';

                if (nameNormalized.includes(normalizedSearch) || emailNormalized.includes(normalizedSearch)) {
                    // Garante que não sobrescrevemos um resultado já adicionado
                    if (!results[userId]) {
                        results[userId] = {
                            uid: userId,
                            displayName: snapData.displayName || '',
                            email: snapData.email || '',
                            photoURL: snapData.photoURL || ''
                        };
                    }
                }
            });
        };

        processSnapshot(nameSnapshot);
        processSnapshot(emailSnapshot);

        console.log(`Busca concluída. Encontrados ${Object.values(results).length} resultados.`);
        return Object.values(results);

    } catch (error) {
        console.error('Erro fatal na Cloud Function searchUsersV2:', error);
        
        // Se o erro já for um HttpsError, propaga-o.
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }

        // Para qualquer outro erro inesperado, lança um erro 'internal'.
        throw new functions.https.HttpsError('internal', 'Ocorreu um erro interno inesperado ao buscar utilizadores. Por favor, verifique os logs da função para mais detalhes.');
    }
});


exports.syncUserIndex = functions.firestore.document('/users/{userId}')
    .onWrite(async (change, context) => {
        const { userId } = context.params;
        const afterData = change.after.data();
        const beforeData = change.before.data();

        // If user is deleted, remove from index
        if (!afterData) {
            const organizationId = beforeData?.organizationId;
            if (organizationId) {
                console.log(`Usuário ${userId} excluído da organização ${organizationId}. Removendo do índice.`);
                const searchIndexRef = admin.database().ref(`/search_index/${organizationId}/${userId}`);
                return searchIndexRef.remove();
            }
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
            displayName: displayName || '',
            email: email || '',

            photoURL: photoURL || ''
        };

        console.log(`Sincronizando índice para usuário ${userId} na organização ${organizationId}`);
        return searchIndexRef.set(indexData);
    });



exports.cleanupOldMessages = functions.pubsub.schedule('0 1 * * *')
    .timeZone('America/Sao_Paulo')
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

