import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Img,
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
  websUrl: string
}

const WebRemovedNotAPlaceEmail = ({ webTitle, websUrl }: props) => {
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        Webs are for whole places, with organisations listed within them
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
          <Text style={paragraph}>
            Thanks for joining Resilience Web! We noticed you set up a web for{' '}
            <strong>{webTitle}</strong>. It's an easy mix-up to make, but a
            "web" is meant to cover a whole place, like a town or city, with
            individual organisations added as listings within it.
          </Text>
          <Text style={paragraph}>
            We've removed the one you created to keep the directory easy to use.
          </Text>
          <Text style={paragraph}>
            Listings are for local groups and organisations working on social
            and environmental justice, such as community gardens, repair cafes,
            food banks and campaign groups. If that sounds like yours and your
            area already has a web, you can propose a listing there. If it
            doesn't have one yet, you're very welcome to start one for the whole
            area.
          </Text>
          <Section style={btnContainer}>
            <Button style={button} href={websUrl}>
              See existing webs
            </Button>
          </Section>
          <Text style={paragraph}>
            If you're not sure which fits, just reply to tell us where you're
            based and we'll point you in the right direction.
          </Text>
          <Text style={paragraph}>
            Warm wishes,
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

export default WebRemovedNotAPlaceEmail
