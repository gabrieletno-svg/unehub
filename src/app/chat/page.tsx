
'use client';

import React, { useState, useEffect } from 'react';
import { ChannelList } from '@/components/chat/channel-list';
import { ConversationWindow } from '@/components/chat/conversation-window';
import { Menu, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Channel, UserProfile } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
  writeBatch,
  getDocs,
  limit,
  orderBy,
  updateDoc
} from 'firebase/firestore';


export default function ChatPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [directMessages, setDirectMessages] = useState<Channel[]>([]);
  const [selectedChat, setSelectedChat] = useState<Channel | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  
  const isMobile = useIsMobile();
  const { currentUser, db } = useAuth();
  const { toast } = useToast();
  

  useEffect(() => {
    if (!currentUser || !db) return;

    // Listener para canais de setor
    const channelsQuery = query(collection(db, 'channels'));
    const unsubscribeChannels = onSnapshot(channelsQuery, (snapshot) => {
      const channelsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Channel));
      setChannels(channelsData);
    });

    // Listener para conversas diretas
    const dmsQuery = query(
        collection(db, 'directMessages'), 
        where('members', 'array-contains', currentUser.uid)
    );

    const unsubscribeDMs = onSnapshot(dmsQuery, async (snapshot) => {
      const dmsData: Channel[] = await Promise.all(snapshot.docs.map(async (docData) => {
        const data = docData.data();
        const otherUserId = data.members.find((uid: string) => uid !== currentUser.uid);
        let name = 'Conversa';
        let avatar = '';

        if (otherUserId) {
          try {
            const userDoc = await getDoc(doc(db, 'users', otherUserId));
            if (userDoc.exists()) {
              name = userDoc.data().displayName || userDoc.data().email;
              avatar = userDoc.data().photoURL;
            }
          } catch (e) {
            console.error("Error fetching user data for DM:", e);
          }
        }
        
        return {
          id: docData.id,
          ...data,
          name,
          avatar,
          type: 'dm'
        } as Channel;
      }));
      setDirectMessages(dmsData);
    });

    return () => {
      unsubscribeChannels();
      unsubscribeDMs();
    };
  }, [currentUser, db]);
  
  const handleSelectChat = async (chat: Channel) => {
    setSelectedChat(chat);
    if (isMobile) {
      setIsSheetOpen(false);
    }
    // Marcar mensagens como lidas
    if (currentUser && db && chat.unreadCount && chat.unreadCount[currentUser.uid] > 0) {
      const chatRef = doc(db, chat.type === 'channel' ? 'channels' : 'directMessages', chat.id);
      await updateDoc(chatRef, {
        [`unreadCount.${currentUser.uid}`]: 0
      });
    }
  };

  const handleAddChannel = async (name: string) => {
    if (!currentUser || !db) return;
    try {
      await addDoc(collection(db, 'channels'), {
        name,
        type: 'channel',
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
        members: [currentUser.uid],
        unreadCount: { [currentUser.uid]: 0 },
      });
      toast({ title: 'Canal criado com sucesso!' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Erro ao criar canal.' });
    }
  };

  const handleAddDirectMessage = async (user: UserProfile) => {
     if (!currentUser || !db) return;

    // Combinação de UIDs para um ID de documento consistente
    const dmId = [currentUser.uid, user.uid].sort().join('_');
    const dmRef = doc(db, 'directMessages', dmId);
    const dmSnap = await getDoc(dmRef);

    if (dmSnap.exists()) {
        handleSelectChat(dmSnap.data() as Channel);
        return;
    }

    try {
      const newDMData = {
        id: dmId,
        uid: dmId,
        type: 'dm',
        name: user.displayName || user.email, // Será atualizado dinamicamente no cliente
        avatar: user.photoURL,
        members: [currentUser.uid, user.uid],
        unreadCount: {
            [currentUser.uid]: 0,
            [user.uid]: 0
        },
        createdAt: serverTimestamp(),
      }
      
      await setDoc(dmRef, newDMData);

      const newDM = {
          ...newDMData,
          id: dmId, // Garantir que o id está aqui para o cliente
      } as Channel

      handleSelectChat(newDM);

      toast({ title: `Conversa com ${user.displayName || user.email} iniciada!` });
    } catch (error) {
        console.error(error);
      toast({ variant: 'destructive', title: 'Erro ao iniciar conversa.' });
    }
  };


  const channelListComponent = (
    <ChannelList
      channels={channels}
      directMessages={directMessages}
      selectedChat={selectedChat}
      onSelectChat={handleSelectChat}
      onAddChannel={handleAddChannel}
      onAddDirectMessage={handleAddDirectMessage}
    />
  );
  
  if (!currentUser) {
    return null;
  }

  if (isMobile) {
     return (
       <div className="flex h-full border-t">
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetContent side="left" className="p-0 w-80">
              {channelListComponent}
            </SheetContent>
          </Sheet>
          
          <div className="flex-1 flex flex-col">
            {selectedChat ? (
              <ConversationWindow
                key={selectedChat.id}
                chat={selectedChat}
                onBack={() => {
                  setSelectedChat(null);
                  setIsSheetOpen(true);
                }}
              />
            ) : (
              <div className="flex flex-1 items-center justify-center text-center">
                <div className='flex flex-col items-center gap-4'>
                  <MessageSquare className="w-16 h-16 text-muted-foreground/50" />
                  <p className="text-muted-foreground">Selecione uma conversa para começar</p>
                  <Button onClick={() => setIsSheetOpen(true)}>
                    <Menu className="mr-2 h-4 w-4" />
                    Abrir Menu
                  </Button>
                </div>
              </div>
            )}
          </div>
       </div>
     );
  }

  return (
    <div className="flex h-full border-t">
      <div className="hidden md:flex flex-col w-80 border-r bg-card/50">
        {channelListComponent}
      </div>

      <div className="flex-1 flex flex-col">
        {selectedChat ? (
          <ConversationWindow key={selectedChat.id} chat={selectedChat} />
        ) : (
          <div className="flex flex-1 items-center justify-center text-muted-foreground">
             <div className='flex flex-col items-center gap-4'>
                <MessageSquare className="w-20 h-20 text-muted-foreground/50" />
                <p>Selecione ou crie uma conversa para começar</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
