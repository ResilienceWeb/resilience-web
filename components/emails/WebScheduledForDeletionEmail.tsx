import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from 'react-email'
import {
  main,
  container,
  logo,
  paragraph,
  btnContainer,
  button,
  hr,
  footer,
} from './styles'

type props = {
  webTitle: string
  deletionDate: string
  adminUrl: string
  isReminder: boolean
}

const WebScheduledForDeletionEmail = ({
  webTitle,
  deletionDate,
  adminUrl,
  isReminder,
}: props) => {
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        {`${webTitle} Resilience Web will be deleted on ${deletionDate}`}
      </Preview>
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
          {isReminder ? (
            <Text style={paragraph}>
              A reminder that <strong>{webTitle} Resilience Web</strong> will be
              deleted in a week, on <strong>{deletionDate}</strong>.
            </Text>
          ) : (
            <Text style={paragraph}>
              Nobody on the team behind{' '}
              <strong>{webTitle} Resilience Web</strong> has used it for 6
              months, and it has only a few listings, so we will delete it on{' '}
              <strong>{deletionDate}</strong>.
            </Text>
          )}
          <Text style={paragraph}>
            If you'd like to keep it, just sign in before then. Signing in or
            making any change to the web keeps it, and there's nothing else you
            need to do.
          </Text>
          <Section style={btnContainer}>
            <Button style={button} href={adminUrl}>
              Keep this web
            </Button>
          </Section>
          <Text style={paragraph}>
            If you've stopped working on it, you don't need to do anything. And
            if you need help getting it going again, get in touch at{' '}
            <Link href="mailto:info@resilienceweb.org.uk">
              info@resilienceweb.org.uk
            </Link>
            .
          </Text>
          <Text style={paragraph}>
            Best,
            <br />
            The Resilience Web CIC team
          </Text>
          <Hr style={hr} />
          <Text style={footer}>Resilience Web CIC</Text>
        </Container>
      </Body>
    </Html>
  )
}

export default WebScheduledForDeletionEmail
