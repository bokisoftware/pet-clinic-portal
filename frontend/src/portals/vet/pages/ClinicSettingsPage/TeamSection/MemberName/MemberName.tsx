import './MemberName.css';
import Typography from '@mui/material/Typography';
import type { Member } from '../TeamSection';

export type Props = { member: Member; isYou: boolean };

export function MemberName({ member, isYou }: Props) {
  return (
    <div className="member-name">
      <Typography variant="body2" className="name">
        {member.displayName}
        {isYou && (
          <Typography component="span" className="you">
            You
          </Typography>
        )}
      </Typography>
      <Typography variant="caption" className="email">
        {member.email}
      </Typography>
    </div>
  );
}
