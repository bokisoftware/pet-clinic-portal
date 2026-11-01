import './PrivacyPage.css'
import Card from '@mui/material/Card'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import { Link as RouterLink } from 'react-router'

const CONTACT = import.meta.env['VITE_PRIVACY_CONTACT'] ?? ''

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: 'Who runs this',
    body: [
      'Pet Portal is a non-commercial portfolio project. Nothing here is sold, and the clinics, vets, pet owners and pets are fictional.',
    ],
  },
  {
    title: 'What is processed',
    body: [
      'Your IP address and request data pass through Cloudflare, which carries traffic to the demo. The demo itself stores only a salted hash of your network, used to limit how many sandboxes and AI requests one network can use.',
      'One cookie keeps you signed in to your sandbox. It is needed for the demo to work. There are no analytics and no tracking cookies.',
      'What you type into the assistant, visit notes, "Refine with AI", records import and message replies is sent to OpenRouter to produce an answer. Only model providers that neither store nor train on prompts are used.',
      'Anything you enter in your sandbox clinic stays in that sandbox.',
    ],
  },
  {
    title: 'Why',
    body: [
      'To run the demo, to keep it available for everyone by limiting abuse, and to answer AI requests.',
    ],
  },
  {
    title: 'Processors',
    body: ['Cloudflare (network, tunnel, human check) and OpenRouter (AI requests).'],
  },
  {
    title: 'How long',
    body: [
      'Every sandbox, with everything entered in it, and the per-network counters are deleted at the nightly reset at 03:00 UTC. Server logs are kept for a few days, with IP addresses hashed and no request bodies.',
    ],
  },
  {
    title: 'Your data',
    body: [
      "Please don't enter real personal or medical information. If you did and want it removed before the nightly reset, get in touch.",
    ],
  },
]

export function PrivacyPage() {
  return (
    <div className="privacy-page" data-testid="privacy-page">
      <Container maxWidth="md">
        <Card className="card">
          <Typography className="brand" component="p">
            <PetsIcon fontSize="small" />
            Pet Portal
          </Typography>
          <Typography variant="h4" component="h1">
            Privacy
          </Typography>
          {SECTIONS.map((section) => (
            <section key={section.title} className="section">
              <Typography variant="h6" component="h2">
                {section.title}
              </Typography>
              {section.body.map((paragraph) => (
                <Typography key={paragraph} variant="body1" className="paragraph">
                  {paragraph}
                </Typography>
              ))}
            </section>
          ))}
          <section className="section">
            <Typography variant="h6" component="h2">
              Contact
            </Typography>
            <Typography variant="body1" className="paragraph" data-testid="privacy-contact">
              {CONTACT ? (
                <Link href={`mailto:${CONTACT}`}>{CONTACT}</Link>
              ) : (
                'Use the contact address in the project README.'
              )}
            </Typography>
          </section>
          <Typography variant="body2">
            <Link component={RouterLink} to="/">
              Back to the demo
            </Link>
          </Typography>
        </Card>
      </Container>
    </div>
  )
}
