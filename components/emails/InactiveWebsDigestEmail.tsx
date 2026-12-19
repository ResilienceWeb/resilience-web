import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Preview,
  Text,
} from 'react-email'
import {
  main,
  container,
  logo,
  paragraph,
  listItem,
  hr,
  footer,
} from './styles'

export type DigestWeb = { slug: string; title: string; detail: string }

type props = {
  isDryRun: boolean
  wouldBeScheduled: DigestWeb[]
  scheduled: DigestWeb[]
  deleted: DigestWeb[]
  skipped: DigestWeb[]
}

const Section = ({ heading, webs }: { heading: string; webs: DigestWeb[] }) => {
  if (webs.length === 0) return null
  return (
    <>
      <Text style={{ ...paragraph, fontWeight: 'bold' }}>
        {heading} ({webs.length})
      </Text>
      {webs.map((web) => (
        <Text key={web.slug} style={listItem}>
          {web.title} ({web.slug}): {web.detail}
        </Text>
      ))}
    </>
  )
}

const InactiveWebsDigestEmail = ({
  isDryRun,
  wouldBeScheduled,
  scheduled,
  deleted,
  skipped,
}: props) => {
  const isEmpty =
    wouldBeScheduled.length +
      scheduled.length +
      deleted.length +
      skipped.length ===
    0

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Inactive webs this week</Preview>
      <Body style={main}>
        <Container style={container}>
          <Img
            src="https://resilienceweb.org.uk/logo.png"
            width="148"
            height="55"
            alt="Resilience Web CIC logo"
            style={logo}
          />
          <Text style={paragraph}>Hello 👋</Text>
          {isDryRun ? (
            <Text style={paragraph}>
              Deleting inactive webs is in <strong>dry run</strong>: no team has
              been emailed and nothing has been deleted. Set
              INACTIVE_WEB_DELETION=live to start.
            </Text>
          ) : (
            <Text style={paragraph}>
              Here's what happened to inactive webs this week.
            </Text>
          )}
          {isEmpty && <Text style={paragraph}>Nothing to report.</Text>}
          <Section
            heading="Would be scheduled for deletion"
            webs={wouldBeScheduled}
          />
          <Section heading="Scheduled for deletion" webs={scheduled} />
          <Section heading="Deleted this week" webs={deleted} />
          <Section
            heading="Inactive but nobody to warn, so kept"
            webs={skipped}
          />
          <Hr style={hr} />
          <Text style={footer}>Resilience Web CIC</Text>
        </Container>
      </Body>
    </Html>
  )
}

export default InactiveWebsDigestEmail
