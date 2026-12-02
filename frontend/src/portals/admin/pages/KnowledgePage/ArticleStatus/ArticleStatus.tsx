import './ArticleStatus.css';
import Stack from '@mui/material/Stack';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import type { KnowledgeArticle } from '../../../../../api/generated';

export type Props = { article: KnowledgeArticle };

export function ArticleStatus({ article }: Props) {
  return (
    <Stack direction="row" className="article-status">
      <StatusDot
        label={article.published ? 'published' : 'draft'}
        tone={article.published ? 'success' : 'neutral'}
        testId="article-status"
      />
      {article.chunkCount === 0 && (
        <StatusDot label="not searchable" tone="warning" testId="article-not-indexed" />
      )}
    </Stack>
  );
}
