'use server';

import { AccessToken } from 'livekit-server-sdk';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const { room, username, apiKey, apiSecret, wsUrl } = await req.json();

  if (!room || !username || !apiKey || !apiSecret || !wsUrl) {
    return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
  }

  if (!apiKey || !apiSecret || !wsUrl) {
    return NextResponse.json({ error: 'Server misconfigured. LiveKit credentials are required.' }, { status: 500 });
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity: username,
    name: username,
  });

  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });

  const token = await at.toJwt();

  return NextResponse.json({ token, wsUrl });
}
