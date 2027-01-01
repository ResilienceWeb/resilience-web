import { listing, type ListingFixtureOverrides } from '@/test/fixtures/listing'
import { recordRequests } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { router } from '@/test/next-navigation'
import { present } from '@/test/present'
import { renderPage } from '@/test/render'
import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { toast } from 'sonner'
import { describe, expect, it, vi } from 'vitest'
import ListingEditReview from '../ListingEditReview.tsx'

// Toasts render into a <Toaster> that the review doesn't mount by itself
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

/**
 * What a web editor sees when someone has suggested a change to one of their
 * listings: the listing as it stands with the suggestion marked on top of it,
 * and the two decisions they can make about it.
 *
 * The review is deliberately a diff rather than a preview of the result — an
 * editor has to be able to tell what would change, including that a field they
 * care about would be emptied.
 */

const CURRENT_SPEC: ListingFixtureOverrides = {
  id: 12,
  title: 'Bike Kitchen',
  description: 'Volunteers help you fix your own bicycle.',
  website: 'https://bikekitchen.org',
  tags: [
    { id: 1, label: 'Volunteer-run' },
    { id: 2, label: 'Free' },
  ],
  socials: [
    { platform: 'instagram', url: 'https://instagram.com/bikekitchen' },
  ],
  actions: [{ type: 'donate', url: 'https://bikekitchen.org/donate' }],
}

const CURRENT = listing(CURRENT_SPEC)

/** The listing as the suggestion would leave it. */
const suggesting = (changes: ListingFixtureOverrides) =>
  listing({ ...CURRENT_SPEC, ...changes })

function renderReview(editedListing: Listing, { onAccept = vi.fn() } = {}) {
  return {
    onAccept,
    ...renderPage(
      <ListingEditReview
        listing={CURRENT}
        editedListing={editedListing}
        handleSubmit={onAccept}
        webSlug="bristol"
      />,
    ),
  }
}

/** A field's section, found by the heading the review gives it. */
const section = (label: string) =>
  present(screen.getByRole('heading', { name: label }).parentElement)

describe('the suggested-edit review', () => {
  it('shows the old and the new wording side by side', () => {
    renderReview(
      suggesting({
        title: 'Bristol Bike Kitchen',
        description: 'Volunteers help you fix your own bicycle every Sunday.',
      }),
    )

    expect(section('Title')).toHaveTextContent('Bristol')
    expect(section('Title')).toHaveTextContent('Bike Kitchen')
    expect(section('Description')).toHaveTextContent('every Sunday')
  })

  it('shows a formatted description with the changes marked in it', () => {
    renderReview(
      suggesting({
        description:
          '<p>Volunteers help you fix your <strong>own</strong> bicycle.</p><ul><li>Every Sunday</li></ul>',
      }),
    )

    const description = section('Description')
    expect(description).not.toHaveTextContent('<')
    expect(within(description).getByRole('listitem')).toHaveTextContent(
      'Every Sunday',
    )
    expect(
      within(description)
        .getAllByRole('insertion')
        .map((ins) => ins.textContent)
        .join(' '),
    ).toContain('Every Sunday')
  })

  it('marks wording taken out of the description as removed', () => {
    renderReview(
      suggesting({ description: '<p>Volunteers help you fix bicycles.</p>' }),
    )

    expect(
      within(section('Description'))
        .getAllByRole('deletion')
        .map((del) => del.textContent)
        .join(' '),
    ).toContain('your own')
  })

  it('does not run a script hidden in a suggested description', () => {
    renderReview(
      suggesting({
        description:
          '<p>Volunteers help you fix your own bicycle.</p><img src="x" onerror="alert(1)"><script>alert(2)</script>',
      }),
    )

    const description = section('Description')
    expect(description?.querySelector('script')).toBeNull()
    expect(description?.querySelector('[onerror]')).toBeNull()
  })

  it('leaves out the fields the suggestion does not touch', () => {
    renderReview(suggesting({ title: 'Bristol Bike Kitchen' }))

    expect(screen.getByRole('heading', { name: 'Title' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Description' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Website' })).toBeNull()
    expect(
      screen.queryByRole('heading', {
        name: 'Contact email for organisation',
      }),
    ).toBeNull()
  })

  it('spells out that a field would be emptied', () => {
    renderReview(suggesting({ website: '' }))

    expect(section('Website')).toHaveTextContent('https://bikekitchen.org')
    expect(section('Website')).toHaveTextContent('(deleted)')
  })

  it('shows which tags would be added, removed and left alone', () => {
    renderReview(
      suggesting({
        tags: [
          { id: 1, label: 'Volunteer-run' },
          { id: 5, label: 'Repair' },
        ],
      }),
    )

    expect(section('Tags')).toHaveTextContent('Added:+ Repair')
    expect(section('Tags')).toHaveTextContent('Removed:Free')
    expect(section('Tags')).toHaveTextContent('Unchanged:Volunteer-run')
  })

  it('says nothing about tags when they are untouched', () => {
    renderReview(suggesting({ title: 'Bristol Bike Kitchen' }))

    expect(screen.queryByRole('heading', { name: 'Tags' })).toBeNull()
  })

  it('shows a social media link that would be replaced', () => {
    renderReview(
      suggesting({
        socials: [
          { platform: 'instagram', url: 'https://instagram.com/bristolbikes' },
        ],
      }),
    )

    expect(
      screen.getByText('https://instagram.com/bikekitchen'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('https://instagram.com/bristolbikes'),
    ).toBeInTheDocument()
  })

  it('marks a social media link that would be dropped as removed', () => {
    renderReview(suggesting({ socials: [] }))

    expect(screen.getByText('(removed)')).toBeInTheDocument()
    expect(
      screen.getByText('https://instagram.com/bikekitchen'),
    ).toBeInTheDocument()
  })

  it('marks a new action button as added', () => {
    renderReview(
      suggesting({
        actions: [
          { type: 'donate', url: 'https://bikekitchen.org/donate' },
          { type: 'volunteer', url: 'https://bikekitchen.org/volunteer' },
        ],
      }),
    )

    expect(
      screen.getByText('https://bikekitchen.org/volunteer'),
    ).toBeInTheDocument()
    expect(screen.getByText('(added)')).toBeInTheDocument()
  })
})

describe('deciding on a suggested edit', () => {
  it('applies the suggestion when the editor accepts it', async () => {
    const { user, onAccept } = renderReview(
      suggesting({ title: 'Bristol Bike Kitchen' }),
    )

    await user.click(screen.getByRole('button', { name: /accept changes/i }))

    expect(onAccept).toHaveBeenCalled()
  })

  it('throws the suggestion away when the editor rejects it', async () => {
    const rejected = recordRequests({})
    server.use(http.delete('/api/listings/:slug/edit', rejected.resolver))

    const { user, onAccept } = renderReview(
      suggesting({ title: 'Bristol Bike Kitchen' }),
    )

    await user.click(screen.getByRole('button', { name: 'Reject' }))

    await waitFor(() => expect(rejected.calls).toHaveLength(1))
    expect(rejected.calls[0]?.url.pathname).toBe(
      '/api/listings/bike-kitchen/edit',
    )
    expect(rejected.calls[0]?.url.searchParams.get('web')).toBe('bristol')
    expect(rejected.calls[0]?.url.searchParams.get('edit')).toBe('12')
    expect(onAccept).not.toHaveBeenCalled()
    await waitFor(() => expect(router.back).toHaveBeenCalled())
  })

  it('stays put and says so when the rejection fails', async () => {
    server.use(
      http.delete('/api/listings/:slug/edit', () =>
        HttpResponse.json({ error: 'Already reviewed' }, { status: 404 }),
      ),
    )
    const { user } = renderReview(suggesting({ title: 'New name' }))

    await user.click(screen.getByRole('button', { name: 'Reject' }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.any(String), {
        description: 'Already reviewed',
      }),
    )
    expect(router.back).not.toHaveBeenCalled()
  })

  it('takes no second decision while the first is being saved', () => {
    renderPage(
      <ListingEditReview
        listing={CURRENT}
        editedListing={suggesting({ title: 'New name' })}
        handleSubmit={vi.fn()}
        isAccepting
        webSlug="bristol"
      />,
    )

    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: /accept changes/i }),
    ).toBeDisabled()
  })
})
