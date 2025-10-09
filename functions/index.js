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
 * Função agendada para limpar mensagens no RTDB com mais de 7 dias de idade.
 * * Estratégia de Economia:
 * 1. Conserva o limite de 1 GB do plano Spark.
 * 2. Mantém os nós de chat 'leves', otimizando a velocidade de leitura e sincronização.
 * 3. Reduz a indexação necessária pelo servidor para consultas 'limitToLast'.
 */
exports.cleanupOldMessages = functions.pubsub.schedule('0 1 * * *') // Executa diariamente à 1:00 AM
    .timeZone('America/Sao_Paulo') // Define o fuso horário para consistência
    .onRun(async (context) => {
        
        console.log('--- Iniciando rotina de limpeza de mensagens (7 dias) ---');

        // Tempo limite: 7 dias em milissegundos
        const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
        
        const db = admin.database();
        const chatsRef = db.ref('chats');

        try {
            // 1. Buscando o snapshot de todos os canais de chat
            const channelsSnapshot = await chatsRef.once('value');
            if (!channelsSnapshot.exists()) {
                console.log('Nenhum canal de chat encontrado. Finalizando limpeza.');
                return null;
            }

            const channels = channelsSnapshot.val();
            const cleanupPromises = [];
            
            // 2. Iterando sobre cada canal (channelId: 'uid1_uid2')
            for (const channelId in channels) {
                if (channels.hasOwnProperty(channelId)) {
                    const messagesRef = db.ref(`chats/${channelId}/messages`);
                    
                    // 3. Consulta OTIMIZADA: Encontra mensagens com timestamp <= 7 dias atrás
                    // O campo 'timestamp' é onde o serverTimestamp() é armazenado.
                    const oldMessagesQuery = messagesRef
                        .orderByChild('timestamp')
                        .endAt(sevenDaysAgo);

                    const oldMessagesSnapshot = await oldMessagesQuery.once('value');

                    if (oldMessagesSnapshot.exists()) {
                        const updates = {};
                        // 4. Preparando a deleção em massa (configurando o valor para null)
                        oldMessagesSnapshot.forEach(childSnapshot => {
                            updates[childSnapshot.key] = null; 
                        });

                        // 5. Executando a deleção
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

            // 6. Aguardando a conclusão de todas as operações de limpeza
            await Promise.all(cleanupPromises);
            
            console.log('--- Limpeza de mensagens concluída com sucesso. ---');
            return null;

        } catch (error) {
            console.error('Erro geral durante a execução da função de limpeza agendada:', error);
            return null;
        }
    });
