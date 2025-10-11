
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/auth-context';
import { useUser } from '@/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, User, Camera } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";

export default function ProfilePage() {
    const { user: currentUser } = useUser();
    const { updateUserProfile } = useAuth();
    const { toast } = useToast();

    const [displayName, setDisplayName] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (currentUser) {
            setDisplayName(currentUser.displayName || '');
        }
    }, [currentUser]);

    const handleAvatarClick = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

    const handleFileChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || !currentUser) return;

        setIsUploading(true);
        try {
            const storage = getStorage();
            // Utiliza um nome de ficheiro consistente para sobrescrever avatares antigos
            const storageRef = ref(storage, `avatars/${currentUser.uid}/profile.jpg`);
            
            const snapshot = await uploadBytes(storageRef, file);
            const photoURL = await getDownloadURL(snapshot.ref);

            await updateUserProfile({ photoURL });

            toast({ title: "Foto de perfil atualizada!" });
        } catch (error) {
            console.error("Error uploading file:", error);
            toast({
                variant: 'destructive',
                title: 'Erro no Upload',
                description: 'Não foi possível carregar a sua nova foto de perfil.',
            });
        } finally {
            setIsUploading(false);
        }
    }, [currentUser, updateUserProfile, toast]);


    const handleSaveChanges = useCallback(async () => {
        if (!currentUser || !displayName.trim() || displayName === currentUser.displayName) return;

        setIsSaving(true);
        try {
            await updateUserProfile({ displayName: displayName.trim() });
            toast({ title: "Perfil atualizado com sucesso!" });
        } catch (error) {
            console.error("Error updating profile:", error);
            toast({
                variant: 'destructive',
                title: 'Erro ao Salvar',
                description: 'Não foi possível atualizar o seu perfil.',
            });
        } finally {
            setIsSaving(false);
        }
    }, [currentUser, displayName, updateUserProfile, toast]);

    if (!currentUser) {
        return (
            <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const isFormDisabled = isSaving || isUploading;

    return (
        <main className="flex-1 p-4 md:p-6 lg:p-8">
            <div className="max-w-2xl mx-auto">
                <Card>
                    <CardHeader>
                        <CardTitle>Perfil</CardTitle>
                        <CardDescription>Personalize as informações da sua conta.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                        <div className="flex items-center gap-6">
                            <div className='relative'>
                                <Avatar className="h-24 w-24 border-2 border-primary/50">
                                    <AvatarImage src={currentUser.photoURL || undefined} alt={currentUser.displayName || 'User'} />
                                    <AvatarFallback className="text-3xl">
                                        <User />
                                    </AvatarFallback>
                                </Avatar>
                                <Button 
                                    size="icon" 
                                    className="absolute bottom-0 right-0 rounded-full h-8 w-8"
                                    onClick={handleAvatarClick}
                                    disabled={isUploading}
                                    aria-label="Alterar foto de perfil"
                                >
                                    {isUploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Camera className="h-4 w-4" />}
                                </Button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileChange}
                                    className="hidden"
                                    accept="image/png, image/jpeg"
                                />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold">{currentUser.displayName || 'Utilizador'}</h2>
                                <p className="text-muted-foreground">{currentUser.email}</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="displayName">Nome de Exibição</Label>
                                <Input
                                    id="displayName"
                                    value={displayName}
                                    onChange={(e) => setDisplayName(e.target.value)}
                                    placeholder="Como quer ser chamado?"
                                    disabled={isFormDisabled}
                                />
                            </div>
                            
                            <Button onClick={handleSaveChanges} disabled={isFormDisabled || displayName.trim() === (currentUser.displayName || '')}>
                                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {isSaving ? 'A Salvar...' : 'Salvar Alterações'}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}

    