import './CitationList.css'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'
import ArticleIcon from '@mui/icons-material/Article'
import DescriptionIcon from '@mui/icons-material/Description'
import type { Citation } from '../../../../../api/types'

type Props = { citations: Citation[] }

export function CitationList({ citations }: Props) {
  if (citations.length === 0) return null
  return (
    <div className="citation-list" data-testid="citation-list">
      <Typography className="label" variant="caption">
        Sources
      </Typography>
      <div className="chips">
        {citations.map((c) => (
          <Chip
            key={c.articleId ?? c.recordId ?? c.label}
            className="citation"
            size="small"
            variant="outlined"
            icon={c.articleId ? <ArticleIcon /> : <DescriptionIcon />}
            label={c.label}
            data-testid="citation-item"
          />
        ))}
      </div>
    </div>
  )
}
