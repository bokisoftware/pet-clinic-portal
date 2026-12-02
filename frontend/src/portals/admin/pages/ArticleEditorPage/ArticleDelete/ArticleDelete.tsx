import './ArticleDelete.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { deleteKnowledgeArticleMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { adminPath } from '../../../../../app/paths';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';

export type Props = { articleId: string; title: string };

export function ArticleDelete({ articleId, title }: Props) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const remove = useMutation(deleteKnowledgeArticleMutation());
  return (
    <>
      <Button
        className="article-delete"
        color="error"
        onClick={() => setAsking(true)}
        data-testid="delete-article-button"
      >
        Delete
      </Button>
      <ConfirmDialog
        open={asking}
        title={`Delete "${title}"?`}
        message="Pet owners and the assistant stop seeing it."
        confirmLabel="Delete"
        tone="error"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() =>
          remove.mutate(
            { path: { id: articleId } },
            { onSuccess: () => void navigate(adminPath.knowledge()) },
          )
        }
        onClose={() => {
          setAsking(false);
          remove.reset();
        }}
      />
    </>
  );
}
