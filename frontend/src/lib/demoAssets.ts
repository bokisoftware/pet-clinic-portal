const SAMPLE_LETTER_URL = '/samples/referral-letter.pdf';

export async function fetchSampleLetter(): Promise<File> {
  const response = await fetch(SAMPLE_LETTER_URL);
  if (!response.ok) throw new Error(`Sample letter request failed with ${response.status}`);
  return new File([await response.blob()], 'referral-letter.pdf', { type: 'application/pdf' });
}
