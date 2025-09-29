'use server';

import { AccessToken } from 'livekit-server-sdk';
import { NextRequest, NextResponse } from 'next/server';
import getConfig from 'next/config';

export async function POST(req: NextRequest) {
  const { room, username } = await req.json();

  if (!room || !username) {
    return NextResponse.json({ error: 'Missing required parameters: room and username' }, { status: 400 });
  }
  
  const { serverRuntimeConfig } = getConfig();
  const apiKey = serverRuntimeConfig.livekitApiKey as string;
  const apiSecret = serverRuntimeConfig.livekitApiSecret as string;
  const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL as string;


  if (!apiKey || !apiSecret || !wsUrl) {
    return NextResponse.json({ error: 'Server misconfigured. LiveKit credentials are required.' }, { status: 500 });
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity: username,
    name: username,
  });

  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });

  const token = await at.toJwt();

  return NextResponse.json({ token });
}
