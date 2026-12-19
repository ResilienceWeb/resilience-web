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
import { main, container, logo, paragraph, hr, footer } from './styles'

type Props = {
  webTitle: string
  listingTitle: string
  resolved: boolean
  note: string | null
}

const ListingReportClosedEmail = ({
  webTitle,
  listingTitle,
  resolved,
  note,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      Your report about {listingTitle} on {webTitle} Resilience Web
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Img
          src="https://resilienceweb.org.uk/logo.png"
          width="148"
          height="55"
          alt="Resilience Web"
          style={logo}
        />
        <Text style={paragraph}>Hello 👋</Text>
        <Text style={paragraph}>
          {resolved ? (
            <>
              The {webTitle} Resilience Web team has looked into your report
              about <strong>{listingTitle}</strong> and dealt with it.
            </>
          ) : (
            <>
              The {webTitle} Resilience Web team has looked into your report
              about <strong>{listingTitle}</strong> and decided no change was
              needed.
            </>
          )}
        </Text>
        {note && (
          <Text style={paragraph}>
            <strong>Their note:</strong> {note}
          </Text>
        )}
        <Text style={paragraph}>
          Thank you for helping to keep the Resilience Web accurate.
        </Text>
        <Hr style={hr} />
        <Text style={footer}>
          Resilience Web CIC - Local discovery and collaboration between
          activists and organisations
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ListingReportClosedEmail
