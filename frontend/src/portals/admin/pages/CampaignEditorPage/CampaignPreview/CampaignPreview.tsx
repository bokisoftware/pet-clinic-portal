import './CampaignPreview.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { firstLine, paragraphs } from '../../../../../utils/campaigns';

export type Props = {
  clinicName: string;
  subject: string;
  body: string;
  ctaLabel: string;
  inApp: boolean;
  email: boolean;
};

export function CampaignPreview({ clinicName, subject, body, ctaLabel, inApp, email }: Props) {
  const title = subject.trim() || 'Subject';
  const text = paragraphs(body);
  if (!subject.trim() && text.length === 0) return null;
  return (
    <Stack className="campaign-preview">
      {email && (
        <Stack className="block">
          <Typography variant="body2" component="h3" className="caption">
            Email
          </Typography>
          <Stack className="email" data-testid="preview-email">
            <Typography variant="body2" className="from">
              {clinicName}
            </Typography>
            <Typography className="subject">{title}</Typography>
            <Stack className="mail-body">
              {text.length === 0 ? (
                <Typography variant="body2" className="placeholder">
                  The message appears here.
                </Typography>
              ) : (
                text.map((paragraph, index) => (
                  <Typography key={index} variant="body2" className="paragraph">
                    {paragraph}
                  </Typography>
                ))
              )}
              {ctaLabel.trim() && (
                <Box component="span" className="cta" data-testid="preview-cta">
                  {ctaLabel.trim()}
                </Box>
              )}
            </Stack>
          </Stack>
        </Stack>
      )}
      {inApp && (
        <Stack className="block">
          <Typography variant="body2" component="h3" className="caption">
            Notification
          </Typography>
          <Stack className="notification" data-testid="preview-notification">
            <Typography variant="caption" className="kind">
              From your clinic
            </Typography>
            <Typography variant="body2" className="title">
              {title}
            </Typography>
            <Typography variant="caption" className="line">
              {firstLine(body)}
            </Typography>
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}
