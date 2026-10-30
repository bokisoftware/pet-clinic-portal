import './KnowledgePage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableBody from '@mui/material/TableBody'
import TableRow from '@mui/material/TableRow'
import TableCell from '@mui/material/TableCell'
import Chip from '@mui/material/Chip'
import { useAdminClinics } from '../../../../api/hooks/useAdmin'
import { useCreateArticle, useKnowledgeArticles, useUpdateArticle } from '../../../../api/hooks/useKnowledge'
import type { KnowledgeArticle } from '../../../../api/types'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { ArticleFormDialog } from './ArticleFormDialog'

export function KnowledgePage() {
  const articles = useKnowledgeArticles()
  const clinics = useAdminClinics()
  const create = useCreateArticle()
  const update = useUpdateArticle()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<KnowledgeArticle | null>(null)
  const clinicName = (id: string | null) =>
    id === null ? 'Global' : (clinics.data?.find((c) => c.id === id)?.name ?? '…')

  return (
    <section className="knowledge-page" data-testid="knowledge-page">
      <div className="header">
        <Typography variant="h4" component="h2">
          Knowledge base
        </Typography>
        <Button variant="contained" onClick={() => setCreating(true)} data-testid="create-article-button">
          New article
        </Button>
      </div>
      {articles.isPending && <LoadingState label="Loading articles" />}
      {articles.isError && (
        <ErrorState message="Articles could not be loaded." onRetry={() => void articles.refetch()} />
      )}
      {articles.isSuccess && (
        <TableContainer className="table-scroll">
          <Table size="small" data-testid="articles-table">
            <TableHead>
              <TableRow>
                <TableCell>Title</TableCell>
                <TableCell>Scope</TableCell>
                <TableCell>Species</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {articles.data.map((a) => (
                <TableRow key={a.id} hover data-testid="article-item">
                  <TableCell data-testid="article-title">{a.title}</TableCell>
                  <TableCell>{clinicName(a.clinicId)}</TableCell>
                  <TableCell className="species">
                    <div className="chips">
                      {a.species ? a.species.map((s) => <Chip key={s} label={s} size="small" />) : 'all'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="chips">
                      <Chip
                        label={a.published ? 'published' : 'draft'}
                        size="small"
                        color={a.published ? 'success' : 'default'}
                      />
                      {a.chunkCount === 0 && (
                        <Chip
                          label="not searchable"
                          size="small"
                          color="warning"
                          variant="outlined"
                          data-testid="article-not-indexed"
                        />
                      )}
                    </div>
                  </TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => setEditing(a)} data-testid="edit-article-button">
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <ArticleFormDialog
        open={creating || editing !== null}
        article={editing ?? undefined}
        clinics={clinics.data ?? []}
        onClose={() => {
          setCreating(false)
          setEditing(null)
        }}
        onSubmit={async (body) => {
          if (editing) await update.mutateAsync({ id: editing.id, body })
          else await create.mutateAsync(body)
        }}
      />
    </section>
  )
}
