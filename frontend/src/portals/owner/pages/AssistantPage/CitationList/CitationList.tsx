import './CitationList.css';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArticleIcon from '@mui/icons-material/ArticleOutlined';
import DescriptionIcon from '@mui/icons-material/DescriptionOutlined';
import { Link as RouterLink, useParams } from 'react-router';
import { ownerPath } from '../../../../../app/paths';

import { regionalCitationLabel } from '../../../lib/citations';
import type { Citation } from '../../../../../api/generated';

export type Props = { citations: Citation[]; recordsHref?: string | undefined };

export function CitationList({ citations, recordsHref }: Props) {
  const { clinicSlug = '' } = useParams();
  if (citations.length === 0) return null;
  return (
    <Stack direction="row" className="citation-list" data-testid="citation-list">
      {citations.map((citation) => {
        const key = citation.articleId ?? citation.recordId ?? citation.label;
        const icon = citation.articleId ? (
          <ArticleIcon className="icon" fontSize="inherit" />
        ) : (
          <DescriptionIcon className="icon" fontSize="inherit" />
        );
        if (citation.articleId) {
          return (
            <Link
              key={key}
              component={RouterLink}
              to={ownerPath.article(clinicSlug, citation.articleId)}
              variant="caption"
              className="source"
            >
              {icon}
              <Typography component="span" variant="caption" data-testid="citation-item">
                {regionalCitationLabel(citation.label)}
              </Typography>
            </Link>
          );
        }
        if (citation.recordId && recordsHref) {
          return (
            <Link key={key} component={RouterLink} to={recordsHref} variant="caption" className="source">
              {icon}
              <Typography component="span" variant="caption" data-testid="citation-item">
                {regionalCitationLabel(citation.label)}
              </Typography>
            </Link>
          );
        }
        return (
          <Typography key={key} component="span" variant="caption" className="source plain">
            {icon}
            <Typography component="span" variant="caption" data-testid="citation-item">
              {regionalCitationLabel(citation.label)}
            </Typography>
          </Typography>
        );
      })}
    </Stack>
  );
}
