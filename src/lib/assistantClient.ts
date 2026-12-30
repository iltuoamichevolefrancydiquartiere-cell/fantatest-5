import { auth } from './firebase';

export interface AssistantReply {
  answer: string;
}

export async function askFantafutsalAssistant(params: {
  question: string;
  leagueContext: string;
  actionType?: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Devi essere autenticato per usare Fantafutsal Assistant.');
  }
  const token = await user.getIdToken();

  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      question: params.question,
      leagueContext: params.leagueContext,
      actionType: params.actionType || 'custom',
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    answer?: unknown;
    error?: unknown;
  };

  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'Errore nella comunicazione con Fantafutsal Assistant.',
    );
  }

  if (typeof data.answer !== 'string' || !data.answer.trim()) {
    throw new Error('Risposta vuota ricevuta dall’assistente.');
  }

  return data.answer;
}
