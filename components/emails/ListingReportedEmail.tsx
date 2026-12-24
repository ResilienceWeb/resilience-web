import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Text,
} from 'react-email'
import {
  main,
  container,
  logo,
  paragraph,
  hr,
  footer,
  button,
  btnContainer,
} from './styles'

type Props = {
  webTitle: string
  listingTitle: string
  listingUrl: string
  reason: string
  details: string | null
  reporterEmail: string | null
  dashboardUrl: string
  /** Set on the copy to the platform team, saying why it reached them */
  platformNote?: string
}

const ListingReportedEmail = ({
  webTitle,
  listingTitle,
  listingUrl,
  reason,
  details,
  reporterEmail,
  dashboardUrl,
  platformNote,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      {listingTitle} on {webTitle} Resilience Web was reported: {reason}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Img
          src="https://resilienceweb.org.uk/logo.png"
          width="148"
          height="55"
          alt="Resilience Web logo"
          style={logo}
        />
        <Text style={paragraph}>Hello 👋</Text>
        <Text style={paragraph}>
          Someone has reported a problem with the listing{' '}
          <Link href={listingUrl}>{listingTitle}</Link> on {webTitle} Resilience
          Web.
        </Text>
        {platformNote && <Text style={paragraph}>{platformNote}</Text>}
        <Text style={paragraph}>
          <strong>Reason:</strong> {reason}
        </Text>
        {details && (
          <Text style={paragraph}>
            <strong>Details:</strong> {details}
          </Text>
        )}
        <Text style={paragraph}>
          {reporterEmail ? (
            <>
              <strong>From:</strong> {reporterEmail}. Replying to this email
              reaches them.
            </>
          ) : (
            "They didn't leave an email address."
          )}
        </Text>
        <Text style={paragraph}>
          Nothing has changed on the listing. Once you've looked into it, mark
          the report as resolved or dismissed in the Reports section of the
          dashboard.
        </Text>
        <div style={btnContainer}>
          <Link href={dashboardUrl} style={button}>
            View reports
          </Link>
        </div>
        <Hr style={hr} />
        <Text style={footer}>
          Resilience Web CIC - Local discovery and collaboration between
          activists and organisations
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ListingReportedEmail
