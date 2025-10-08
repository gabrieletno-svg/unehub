
'use client';

import React, { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useAuth } from '@/context/auth-context';
import { collection, query, where, getDocs } from 'firebase/firestore';
import type { UserProfile } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

interface SearchUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserSelect: (user: UserProfile) => void;
}

/**
 * Firestore Data Structure for User Search
 * Collection: /users
 * This collection stores user profile information. Each document ID is the user's UID from Firebase Auth.
 * 
 * Document: {uid} -> {
 *   email: "user@example.com", (string, used for exact match search)
 *   displayName: "User Name", (string, used for exact match search)
 *   photoURL: "http://...", (string, user's avatar)
 *   uid: "firebase-auth-uid" (string, the user's unique ID)
 *   ... other fields
 * }
 */
const searchUserByQuery = async (db: any, searchTerm: string, currentUserUid: string): Promise<UserProfile | null> => {
    if (!searchTerm.trim()) return null;
    const term = searchTerm.trim();

    try {
        const usersRef = collection(db, 'users');
        
        // Execute two separate queries in parallel for email and displayName
        const emailQuery = query(usersRef, where('email', '==', term));
        const nameQuery = query(usersRef, where('displayName', '==', term));

        const [emailSnapshot, nameSnapshot] = await Promise.all([
            getDocs(emailQuery),
            getDocs(nameQuery)
        ]);

        const userMap = new Map<string, UserProfile>();

        // Process email results
        emailSnapshot.forEach((doc) => {
            if (doc.id !== currentUserUid) {
                userMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
            }
        });

        // Process name results, adding only if not already present
        nameSnapshot.forEach((doc) => {
            if (doc.id !== currentUserUid && !userMap.has(doc.id)) {
                userMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
            }
        });
        
        // For this simple search, we return the first user found.
        // If multiple users could be found, this logic would need to be adjusted.
        const foundUsers = Array.from(userMap.values());
        
        return foundUsers.length > 0 ? foundUsers[0] : null;

    } catch (error) {
        console.error("Error searching for user in Firestore:", error);
        throw new Error("Falha ao buscar usuário. Verifique sua conexão ou as permissões.");
    }
}


export function SearchUserModal({ isOpen, onClose, onUserSelect }: SearchUserModalProps) {
    const { currentUser, db } = useAuth();
    const { toast } = useToast();
    const [searchTerm, setSearchTerm] = useState('');
    const [status, setStatus] = useState<'idle' | 'searching' | 'found' | 'not_found'>('idle');
    const [foundUser, setFoundUser] = useState<UserProfile | null>(null);

    const handleSearch = useCallback(async () => {
        if (!db || !currentUser) return;
        setStatus('searching');
        setFoundUser(null);
        try {
            const user = await searchUserByQuery(db, searchTerm, currentUser.uid);
            if (user) {
                setFoundUser(user);
                setStatus('found');
            } else {
                setStatus('not_found');
            }
        } catch (error: any) {
            setStatus('idle');
            toast({
                variant: 'destructive',
                title: 'Erro na Busca',
                description: error.message,
            });
        }
    }, [db, currentUser, searchTerm, toast]);
    
    const resetState = () => {
        setSearchTerm('');
        setStatus('idle');
        setFoundUser(null);
        onClose();
    }

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && resetState()}>
            <DialogContent onPointerDownOutside={(e) => e.preventDefault()}>
                <DialogHeader>
                    <DialogTitle>Iniciar Nova Conversa</DialogTitle>
                    <DialogDescription>
                        Procure por um utilizador pelo seu e-mail ou nome de perfil completo.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex items-center space-x-2 py-4">
                    <Input
                        placeholder="nome@exemplo.com ou Nome Completo"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        disabled={status === 'searching'}
                    />
                    <Button onClick={handleSearch} disabled={status === 'searching' || !searchTerm.trim()}>
                        {status === 'searching' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Procurar'}
                    </Button>
                </div>
                
                <div className="h-24">
                    {status === 'searching' && (
                        <div className="flex items-center justify-center h-full text-muted-foreground">
                            <Loader2 className="h-5 w-5 animate-spin mr-2" /> A procurar...
                        </div>
                    )}
                     {status === 'not_found' && (
                        <div className="flex items-center justify-center h-full text-destructive">
                           Nenhum utilizador encontrado.
                        </div>
                    )}
                    {status === 'found' && foundUser && (
                         <div className="flex flex-col items-center justify-center h-full gap-3">
                            <p className="text-sm text-muted-foreground">Utilizador encontrado:</p>
                            <div className="flex items-center gap-3 p-2 rounded-lg bg-accent w-full justify-center">
                               <Avatar className="h-9 w-9">
                                    <AvatarImage src={foundUser.photoURL || undefined} />
                                    <AvatarFallback>{foundUser.displayName?.[0] || foundUser.email[0]}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <p className="font-semibold">{foundUser.displayName || foundUser.email}</p>
                                    <p className="text-sm text-muted-foreground">{foundUser.email}</p>
                                </div>
                            </div>
                            <Button onClick={() => onUserSelect(foundUser)} className="w-full">
                                Iniciar Conversa
                            </Button>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
