import {
  EMBEDDING_DIMENSIONS,
  type CompleteRequest,
  type Completion,
  type ModelProvider,
  type ToolCall,
} from '../provider.js';

const DIMENSIONS = EMBEDDING_DIMENSIONS;

function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const STOPWORDS = new Set(
  'a an and are as at be by can do for from has have he her his how i if in into is it its me my no not of on or our out she should so than that the their them then they this to up us was we what when which who will with you your'.split(
    ' ',
  ),
);

export function fakeEmbedding(text: string): number[] {
  const v = new Array<number>(DIMENSIONS).fill(0);
  const counts = new Map<string, number>();
  for (const w of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (w.length < 3 || STOPWORDS.has(w)) continue;
    const stem = w.replace(/(ies|es|s)$/u, '');
    counts.set(stem, (counts.get(stem) ?? 0) + 1);
  }
  for (const [stem, n] of counts) {
    const weight = 1 + Math.log(n);
    const h = hash32(stem);
    v[h % DIMENSIONS] = (v[h % DIMENSIONS] ?? 0) + weight;
    const h2 = hash32(`${stem}#`);
    v[h2 % DIMENSIONS] = (v[h2 % DIMENSIONS] ?? 0) + (h2 & 1 ? 0.5 : -0.5) * weight;
  }
  const norm = Math.sqrt(v.reduce((acc, x) => acc + x * x, 0)) || 1;
  return v.map((x) => x / norm);
}

function agentOf(system: string): string {
  const m = /^#\s*agent:\s*([a-z-]+)/im.exec(system);
  return m?.[1] ?? 'unknown';
}

function lastUser(req: CompleteRequest): string {
  for (let i = req.messages.length - 1; i >= 0; i--) {
    const m = req.messages[i];
    if (m && m.role === 'user') return m.content;
  }
  return '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJson(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function parseJsonArray(text: string): unknown[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function triageOf(body: string) {
  if (/blood|bleed|breath|collaps|seizure|poison/i.test(body))
    return {
      urgency: 'urgent',
      reason: 'Owner reports a red-flag sign; needs to be seen today.',
      suggestedAction: 'call',
    };
  if (/vomit|diarrh|limp|lump|worse|swollen|infect/i.test(body))
    return {
      urgency: 'soon',
      reason: 'Symptoms described could worsen over days; examination advised.',
      suggestedAction: 'book',
    };
  return {
    urgency: 'routine',
    reason: 'Follow-up question with no red flags in the message.',
    suggestedAction: 'reply',
  };
}

function labExplanation(data: Record<string, unknown>): string {
  const unit = data['unit'] ? ` ${str(data['unit'])}` : '';
  const range = data['referenceRange'] ? ` of ${str(data['referenceRange'])}` : '';
  const flagged =
    data['flag'] === 'high' || data['flag'] === 'low'
      ? `, and this one is marked ${str(data['flag'])}, which means it sits outside that range`
      : '';
  return `${str(data['test'], 'This test')} is a laboratory test. The result ${str(data['result'])}${unit} is compared with the usual range${range}${flagged}.`;
}

function explanationOf(kind: string, data: Record<string, unknown>, petName: string): string {
  switch (kind) {
    case 'lab':
      return labExplanation(data);
    case 'imaging':
      return `This is a ${str(data['modality'], 'scan')} image of the ${str(data['region'], 'body')}. The findings describe what the vet saw on the image: ${str(data['findings'], 'see the record')}.`;
    case 'visit':
      return `${str(data['diagnosis'], 'The finding')} is what the vet found at this visit for ${petName}. Any medicines listed are the ones usually given for it, at the dose and for the time the vet set.`;
    default:
      return 'This record is part of the medical file.';
  }
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export class FakeProvider implements ModelProvider {
  readonly name = 'fake' as const;
  readonly retrievalMaxDistance = 2;
  readonly requests: CompleteRequest[] = [];

  async embed(texts: string[], _purpose?: unknown): Promise<number[][]> {
    return texts.map(fakeEmbedding);
  }

  async complete(req: CompleteRequest): Promise<Completion> {
    this.requests.push(req);
    const agent = agentOf(req.system);
    const context = parseJson(lastUser(req)) ?? {};
    const usage = { inputTokens: 100, outputTokens: 50 };

    if (agent === 'assistant') {
      const question = str(context['question']);
      const chunks: unknown[] = Array.isArray(context['chunks']) ? context['chunks'] : [];
      const records: unknown[] = Array.isArray(context['records']) ? context['records'] : [];
      const first = chunks[0];
      const firstRecord = records[0];
      const citations: { articleId?: string; recordId?: string }[] = [];
      if (
        typeof first === 'object' &&
        first !== null &&
        'articleId' in first &&
        typeof first.articleId === 'string'
      ) {
        citations.push({ articleId: first.articleId });
      } else if (
        typeof firstRecord === 'object' &&
        firstRecord !== null &&
        'id' in firstRecord &&
        typeof firstRecord.id === 'string'
      ) {
        citations.push({ recordId: firstRecord.id });
      }
      const json = {
        answer: `Scripted answer for: ${question}`,
        citations,
        suggestBooking: /\bbook/i.test(question),
        urgency: /\bbook/i.test(question) ? 'routine' : undefined,
      };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'triage') {
      const reason = str(context['reason']);
      const urgent = /blood|breath/i.test(reason);
      const json = {
        urgency: urgent ? 'urgent' : 'routine',
        note: urgent
          ? 'Mentions bleeding or breathing trouble: see as soon as possible.'
          : 'No red flags in the description.',
      };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'inbox-triage') {
      const conversation: unknown[] = Array.isArray(context['conversation']) ? context['conversation'] : [];
      const last = [...conversation].reverse().find((m) => isRecord(m) && m['from'] === 'owner');
      const body = isRecord(last) ? str(last['body']) : '';
      const json = triageOf(body);
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'quick-replies') {
      const json =
        context['replyingAs'] === 'vet'
          ? {
              suggestions: [
                'Thanks for letting us know; I have added a note to the record.',
                'Could you send a photo so I can take a look?',
                'Please book a visit through the portal so we can examine this.',
              ],
            }
          : {
              suggestions: [
                'Thank you, that helps.',
                'Should I book a visit?',
                'I can send a photo if that helps.',
              ],
            };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'records-structure') {
      const notes = str(context['rawNotes'], lastUser(req));
      const firstLine =
        notes
          .split('\n')
          .map((l) => l.trim())
          .find(Boolean) ?? 'General check-up';
      const json = {
        diagnosis: firstLine.slice(0, 200),
        medications: [{ name: 'As discussed', dosage: 'Per the visit notes', durationDays: 7 }],
        followUpAt: undefined,
      };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'records-summarize') {
      const pet = str(context['petName'], 'your pet');
      const diagnosis = str(context['diagnosis'], 'the findings');
      const text = `${pet} was seen today. The vet found ${diagnosis.toLowerCase()}. Follow the care plan from the visit and get in touch if anything changes.`;
      return { text, usage };
    }

    if (agent === 'notes-refine') {
      const notes = lastUser(req).replace(/\s+/g, ' ').trim();
      const sentence = notes.charAt(0).toUpperCase() + notes.slice(1);
      const text = /S:/.test(req.system)
        ? `S: ${sentence}\nO: Not recorded.\nA: Not recorded.\nP: Not recorded.`
        : `${sentence}${/[.!?]$/.test(sentence) ? '' : '.'}`;
      return { text, usage };
    }

    if (agent === 'admin-briefing') {
      const facts = parseJsonArray(lastUser(req)).filter(isRecord);
      const json = {
        headline: `${facts.length} numbers this week.`,
        items: facts.slice(0, 3).map((fact) => ({
          text: `${str(fact['label'])} is ${str(fact['value'])}.`,
          facts: [str(fact['id'])],
          tone: 'watch',
        })),
      };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'dashboard-insights') {
      const figures: unknown[] = Array.isArray(context['figures']) ? context['figures'] : [];
      const json = {
        findings: figures
          .filter(isRecord)
          .slice(0, 3)
          .map((figure) => ({
            headline: str(figure['label']),
            text: `${str(figure['label'])}: ${str(figure['facts'])}`,
            figure: str(figure['id']),
            tone: 'watch',
          })),
        followUps: [`Which vet saw the most appointments in the last ${str(context['period'], '30 days')}?`],
      };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'analytics') {
      const hasToolResult = req.messages.some((m) => m.role === 'tool');
      const tool = req.tools?.[0];
      if (!hasToolResult && tool) {
        const toolCalls: ToolCall[] = [{ id: 'call-1', name: tool.name, arguments: {} }];
        return { text: '', toolCalls, usage };
      }
      const toolMessage = [...req.messages].reverse().find((m) => m.role === 'tool');
      const result = toolMessage && toolMessage.role === 'tool' ? toolMessage.content : 'no data';
      return { text: `Based on the data: ${result}`, usage };
    }

    if (agent === 'home-care') {
      const pet = str(context['petName'], 'your pet');
      const records: unknown[] = Array.isArray(context['records']) ? context['records'] : [];
      const medicines: string[] = [];
      let found = `${pet} was checked over during the visit.`;
      let comeBack = 'Come back if any of the signs above appear, or whenever you are worried.';
      for (const record of records.filter(isRecord)) {
        const data = isRecord(record['data']) ? record['data'] : {};
        if (record['kind'] === 'medication' && typeof data['medicine'] === 'string')
          medicines.push(`${data['medicine']}: ${str(data['dose'])}. Give it with a little food.`);
        if (record['kind'] === 'visit') {
          if (typeof data['diagnosis'] === 'string')
            found = `The vet found ${data['diagnosis'].toLowerCase()}.`;
          if (typeof data['follow-up'] === 'string')
            comeBack = `Please come back on ${data['follow-up']} for a check.`;
          const prescribed: unknown[] = Array.isArray(data['medicines']) ? data['medicines'] : [];
          for (const m of prescribed.filter(isRecord))
            if (typeof m['medicine'] === 'string')
              medicines.push(`${m['medicine']}: ${str(m['dose'])}. Give it with a little food.`);
        }
      }
      const json = {
        found,
        medicines,
        watchFor: ['Less appetite or no interest in food', 'Vomiting, or being much quieter than usual'],
        comeBack,
      };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'visit-prep') {
      const reason = str(context['reason']);
      const species = str(context['species'], 'pet');
      const records: unknown[] = Array.isArray(context['records']) ? context['records'] : [];
      const lines: string[] = [];
      if (/blood|surgery|dental|sedat|neuter|spay/i.test(reason))
        lines.push('No food from midnight before the visit; water is fine.');
      if (records.some((r) => isRecord(r) && (r['kind'] === 'medication' || r['kind'] === 'visit')))
        lines.push('Bring the medicines your pet is on, or a list with the doses.');
      if (/vaccin|booster/i.test(reason) || records.some((r) => isRecord(r) && r['kind'] === 'vaccination'))
        lines.push('Bring the vaccination record if you have it at home.');
      lines.push(
        species === 'cat' || species === 'rabbit' || species === 'other'
          ? 'Use a carrier with a towel inside and keep it covered on the way.'
          : 'Bring your dog on a short lead and skip a long walk just before.',
      );
      if (context['firstVisit'] === true)
        lines.push('Arrive ten minutes early for the first visit so we can set up the file.');
      lines.push('Write down anything you noticed at home so nothing is forgotten.');
      const json = { lines: lines.slice(0, 5) };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'campaign-draft') {
      const goal = str(context['goal']);
      const paths: unknown[] = Array.isArray(context['paths']) ? context['paths'] : [];
      const pathOf = (index: number) => {
        const entry = paths[index];
        return isRecord(entry) ? str(entry['path']) : '';
      };
      const json = /vaccin|booster|check-?up|visit/i.test(goal)
        ? {
            name: 'Vaccination reminder',
            subject: 'Time for a vaccination check',
            body: 'Our records show that a vaccination for your pet is due or overdue. Keeping vaccinations up to date protects your pet and the animals around it.\n\nBook a visit in the portal and we will check what is needed.',
            ctaLabel: 'Book a visit',
            ctaPath: pathOf(0),
            audience: { vaccinationDue: true },
          }
        : {
            name: 'Clinic news',
            subject: 'News from your clinic',
            body: 'We have a few updates for you and your pet this month.\n\nOpen the portal to see your pets and their records.',
            ctaLabel: 'See your pets',
            ctaPath: pathOf(1),
            audience: {},
          };
      return { text: JSON.stringify(json), json, usage };
    }

    if (agent === 'patient-synopsis') {
      const records: unknown[] = parseJsonArray(lastUser(req));
      return { text: `${records.length} records on file.\nNo red flags in the scripted history.`, usage };
    }

    if (agent === 'article-draft') {
      const title = lastUser(req);
      return { text: `What ${title.toLowerCase()} means for your pet.\n\nWhen to call the clinic.`, usage };
    }

    if (agent === 'record-explain') {
      const pet = isRecord(context['pet']) ? context['pet'] : {};
      const record = isRecord(context['record']) ? context['record'] : {};
      const data = isRecord(record['data']) ? record['data'] : {};
      const petName = str(pet['name'], 'your pet');
      const kind = str(record['kind']);
      const body = explanationOf(kind, data, petName);
      const json = { text: body };
      return { text: JSON.stringify(json), json, usage };
    }

    return { text: `Scripted response (${agent})`, usage };
  }
}
