'use server';

import { AccessToken } from 'livekit-server-sdk';
import { NextRequest, NextResponse } from 'next/server';
import getConfig from 'next/config';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { room, username } = body;
    
    console.log(`Received request for token: room='${room}', username='${username}'`);

    if (!room || !username) {
      console.error('Missing required parameters');
      return NextResponse.json({ error: 'Faltam parâmetros: sala e nome de usuário são obrigatórios' }, { status: 400 });
    }
    
    const { serverRuntimeConfig } = getConfig();
    const apiKey = serverRuntimeConfig.livekitApiKey;
    const apiSecret = serverRuntimeConfig.livekitApiSecret;
    const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;


    if (!apiKey || !apiSecret || !wsUrl) {
      console.error('Server misconfigured. LiveKit credentials are not found.');
      return NextResponse.json({ error: 'Servidor mal configurado. As credenciais do LiveKit são necessárias.' }, { status: 500 });
    }

    const at = new AccessToken(apiKey, apiSecret, {
      identity: username,
      name: username,
    });

    at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });

    const token = await at.toJwt();
    
    console.log(`Successfully generated token for user '${username}' in room '${room}'`);
    return NextResponse.json({ token });

  } catch (error) {
    console.error('Error in POST /api/livekit:', error);
    return NextResponse.json({ error: 'Ocorreu um erro interno no servidor.' }, { status: 500 });
  }
}
