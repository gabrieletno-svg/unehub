'use client';

import React, { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useAuth } from '@/context/auth-context';
import { collection, query, where, getDocs, Firestore } from 'firebase/firestore';
import type { UserProfile } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

interface SearchUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserSelect: (user: UserProfile) => void;
}

/**
 * Firestore Data Structure for User Search
 * Collection: /users (or the path defined in USERS_COLLECTION_PATH)
 * This collection stores user profile information. Each document ID is the user's UID from Firebase Auth.
 *
 * Document: {uid} -> {
 *   email: "user@example.com", (string, used for exact match search)
 *   displayName: "User Name", (string, used for exact match search)
 *   uid: "firebase-auth-uid" (string, the user's unique ID)
 *   ... other fields
 * }
 */
const searchUserByQuery = async (db: Firestore, searchTerm: string, currentUserUid: string): Promise<UserProfile | null> => {
    // --- Critical Search Configurations ---
    // Adjust these variables if your Firestore structure is different.
    const USERS_COLLECTION_PATH = 'users';
    const EMAIL_FIELD_NAME = 'email';
    const DISPLAY_NAME_FIELD_NAME = 'displayName';
    // --- End of Configurations ---

    // Advanced Debug Logs
    console.log("--- Iniciando Busca de Usuário ---");
    console.log("Caminho da Coleção:", USERS_COLLECTION_PATH);
    console.log("Campo de E-mail:", EMAIL_FIELD_NAME);
    console.log("Campo de Nome:", DISPLAY_NAME_FIELD_NAME);
    console.log("Termo Buscado:", searchTerm);
    
    if (!searchTerm.trim()) return null;
    const term = searchTerm.trim();
    const lowercasedTerm = term.toLowerCase();

    try {
        const usersRef = collection(db, USERS_COLLECTION_PATH);
        
        // Tentativa 1 (Prioridade): Busca exata por email (normalizado para minúsculas)
        const emailQuery = query(usersRef, where(EMAIL_FIELD_NAME, '==', lowercasedTerm));
        
        // Tentativa 2 (Alternativa): Busca exata por nome
        const nameQuery = query(usersRef, where(DISPLAY_NAME_FIELD_NAME, '==', term));

        const [emailSnapshot, nameSnapshot] = await Promise.all([
            getDocs(emailQuery),
            getDocs(nameQuery),
        ]);

        if (emailSnapshot.empty) {
            console.log("Falha na busca por E-mail: 0 resultados.");
        } else {
            console.log(`Sucesso na busca por E-mail: ${emailSnapshot.size} resultado(s) encontrado(s).`);
        }
        
        if (nameSnapshot.empty) {
            console.log("Falha na busca por Nome: 0 resultados.");
        } else {
            console.log(`Sucesso na busca por Nome: ${nameSnapshot.size} resultado(s) encontrado(s).`);
        }
        
        const userMap = new Map<string, UserProfile>();

        emailSnapshot.forEach(doc => {
            if (doc.id !== currentUserUid) {
                userMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
            }
        });

        nameSnapshot.forEach(doc => {
            if (doc.id !== currentUserUid) {
                userMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
            }
        });

        if (userMap.size > 0) {
            const foundUser = userMap.values().next().value; // Retorna o primeiro utilizador encontrado
            console.log("--- Fim da Busca (Usuário encontrado) ---");
            return foundUser;
        }

        console.log("--- Fim da Busca (Nenhum usuário encontrado) ---");
        return null;

    } catch (error: any) {
        console.error("ERRO DE PERMISSÃO/REDE NO FIRESTORE:", error.message, error);
        throw new Error("Falha ao buscar usuário. Verifique sua conexão ou as permissões do Firestore.");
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
                
                <div className="h-24 flex flex-col items-center justify-center">
                    {status === 'not_found' && (
                        <p className="text-destructive">Nenhum utilizador encontrado.</p>
                    )}
                    {status === 'found' && foundUser && (
                         <div className="flex flex-col items-center justify-center h-full gap-3 w-full">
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
