export type ArticleFormValues = {
  clinicId: string;
  title: string;
  body: string;
  species: string[];
  published: boolean;
};

export type BodyBlock = { kind: 'paragraph'; text: string } | { kind: 'list'; items: string[] };
