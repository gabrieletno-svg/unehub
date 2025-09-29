
import { AccessToken } from 'livekit-server-sdk';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const room = searchParams.get('room');
  const username = searchParams.get('user');

  if (!room || !username) {
    return NextResponse.json({ error: 'Missing "room" or "user" query parameter' }, { status: 400 });
  }

  // ===================================================================
  //           COLE SUAS CHAVES DO LIVEKIT AQUI
  // ===================================================================
  const apiKey = "COLE_SUA_API_KEY_AQUI";
  const apiSecret = "COLE_SUA_API_SECRET_AQUI";
  // O NEXT_PUBLIC_LIVEKIT_URL continua no .env, mas se não funcionar, pode colar aqui também.
  const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;
  // ===================================================================

  if (!apiKey || !apiSecret || !wsUrl || apiKey === 'COLE_SUA_API_KEY_AQUI') {
    return NextResponse.json({ error: 'Server misconfigured. Please add your LiveKit credentials.' }, { status: 500 });
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity: username,
  });

  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });

  const token = await at.toJwt();

  return NextResponse.json({ token });
}
