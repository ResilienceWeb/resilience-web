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
import type { WeeklyDigest } from '@/lib/weekly-digest'
import { getWebUrl } from '@helpers/config'
import { OPEN_TOO_LONG_DAYS } from '@helpers/listingReports'
import {
  main,
  container,
  logo,
  paragraph,
  listItem,
  hr,
  footer,
} from './styles'

const heading = { ...paragraph, fontWeight: 'bold', marginTop: '24px' }

type WebLine = { slug: string; title: string; detail?: string }

const WebList = ({ title, webs }: { title: string; webs: WebLine[] }) => {
  if (webs.length === 0) return null
  return (
    <>
      <Text style={paragraph}>
        {title} ({webs.length}):
      </Text>
      {webs.map((web) => (
        <Text key={web.slug} style={listItem}>
          • <Link href={getWebUrl(web.slug)}>{web.title}</Link>
          {web.detail ? `: ${web.detail}` : ''}
        </Text>
      ))}
    </>
  )
}

const Stat = ({ label, value }: { label: string; value: number }) => (
  <Text style={listItem}>
    {label}: <strong>{value.toLocaleString('en-GB')}</strong>
  </Text>
)

const WeeklyDigestEmail = ({
  weekStarting,
  stats,
  activeWebs,
  unhandledReports,
  inactive,
}: WeeklyDigest) => {
  const hasInactiveNews =
    inactive.newlyScheduled.length +
      inactive.stillScheduled.length +
      inactive.deleted.length +
      inactive.keptWithNoTeam.length >
    0

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{`Resilience Web: the week since ${weekStarting}`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Img
            src="https://resilienceweb.org.uk/logo.png"
            width="148"
            height="55"
            alt="Resilience Web CIC logo"
            style={logo}
          />
          <Text style={paragraph}>
            Here's what happened on Resilience Web in the week since{' '}
            {weekStarting}.
          </Text>

          <Text style={heading}>Webs</Text>
          <WebList title="New webs" webs={stats.newWebs} />
          <WebList title="Published" webs={stats.publishedWebs} />
          <Stat label="Webs whose team did something" value={activeWebs} />

          <Text style={heading}>Listings</Text>
          <Stat label="Listings added" value={stats.newListings} />
          <Stat label="Proposed by visitors" value={stats.proposedListings} />
          <Stat label="Edits suggested" value={stats.suggestedEdits} />
          <Stat label="Edits accepted" value={stats.acceptedEdits} />

          <Text style={heading}>People</Text>
          <Stat label="New accounts" value={stats.newUsers} />
          <Stat label="Web page views" value={stats.webViews} />
          <Stat label="Listing views" value={stats.listingViews} />
          <Stat
            label="Clicks on listings' volunteer, contact, donate and other links"
            value={stats.listingActions}
          />
          <WebList
            title="Most viewed webs"
            webs={stats.mostViewedWebs.map((web) => ({
              ...web,
              detail: `${web.views.toLocaleString('en-GB')} views`,
            }))}
          />

          <Text style={heading}>Listing reports</Text>
          {unhandledReports.length > 0 ? (
            <>
              <Text style={paragraph}>
                Open for more than {OPEN_TOO_LONG_DAYS} days (
                {unhandledReports.length}):
              </Text>
              {unhandledReports.map((report) => (
                <Text key={report.id} style={listItem}>
                  • {report.listingTitle} on{' '}
                  <Link href={getWebUrl(report.webSlug)}>
                    {report.webTitle}
                  </Link>
                  : {report.detail}
                </Text>
              ))}
            </>
          ) : (
            <Text style={paragraph}>
              No reports open for more than {OPEN_TOO_LONG_DAYS} days.
            </Text>
          )}

          <Text style={heading}>Inactive webs</Text>
          {hasInactiveNews ? (
            <>
              <WebList
                title="Teams warned this week"
                webs={inactive.newlyScheduled}
              />
              <WebList
                title="Still waiting to be deleted"
                webs={inactive.stillScheduled}
              />
              <WebList title="Deleted this week" webs={inactive.deleted} />
              <WebList
                title="Inactive but kept, because there's nobody to warn"
                webs={inactive.keptWithNoTeam}
              />
            </>
          ) : (
            <Text style={paragraph}>Nothing to report.</Text>
          )}

          <Text style={heading}>All time</Text>
          <Stat label="Webs" value={stats.totals.webs} />
          <Stat label="Published webs" value={stats.totals.publishedWebs} />
          <Stat label="Listings" value={stats.totals.listings} />
          <Stat label="Accounts" value={stats.totals.users} />

          <Hr style={hr} />
          <Text style={footer}>Resilience Web CIC</Text>
        </Container>
      </Body>
    </Html>
  )
}

export default WeeklyDigestEmail
