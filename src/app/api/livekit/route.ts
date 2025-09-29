'use server';

import { AccessToken } from 'livekit-server-sdk';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const room = searchParams.get('room');
  const username = searchParams.get('user');

  if (!room || !username) {
    return NextResponse.json({ error: 'Missing "room" or "user" query parameter' }, { status: 400 });
  }

  // Cole suas chaves do LiveKit Cloud aqui
  const apiKey = "COLE_SUA_API_KEY_AQUI";
  const apiSecret = "COLE_SUA_API_SECRET_AQUI";
  const wsUrl = "COLE_SUA_URL_WSS_AQUI";


  if (!apiKey || !apiSecret || !wsUrl || apiKey === "COLE_SUA_API_KEY_AQUI") {
    return NextResponse.json({ error: 'Server misconfigured. Please add your LiveKit credentials.' }, { status: 500 });
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity: username,
    // Opcional: defina um nome para o participante
    name: username,
  });

  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });

  const token = await at.toJwt();

  return NextResponse.json({ token, wsUrl });
}
