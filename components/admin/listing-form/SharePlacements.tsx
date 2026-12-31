'use client'

import { useEffect, useMemo, useState } from 'react'
import { HiTrash } from 'react-icons/hi'
import { Check, ChevronsUpDown } from 'lucide-react'
import { useSession } from '@auth-client'
import { CAPABILITIES } from '@helpers/capabilities'
import { FEATURES, isFeatureEnabled } from '@helpers/features'
import { generateSlug } from '@helpers/utils'
import { cn } from '@components/lib/utils'
import { Button } from '@components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@components/ui/dialog'
import { Input } from '@components/ui/input'
import { Label } from '@components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui/select'
import useCurrentUser from '@hooks/user/useCurrentUser'
import useWebs from '@hooks/webs/useWebs'

type Placement = {
  webId: number
  slug: string
  web: { id: number; slug: string; title: string }
}

type Props = {
  listingId: number
  listingTitle: string
  currentWebId: number
  currentWebTitle: string
  currentSlug: string
  sharedWith: Placement[]
}

export default function SharePlacements({
  listingId,
  listingTitle,
  currentWebId,
  currentWebTitle,
  currentSlug,
  sharedWith: initialSharedWith,
}: Props) {
  const { data: session } = useSession()
  const isAdmin = session?.user?.role === 'admin'

  const { webs } = useWebs()

  const currentWeb = useMemo(
    () => (webs ?? []).find((w: any) => w.id === currentWebId),
    [webs, currentWebId],
  )
  const { user } = useCurrentUser()
  const canShare =
    isAdmin ||
    isFeatureEnabled(FEATURES.shareListings, currentWeb?.features ?? []) ||
    Boolean(user?.capabilities?.includes(CAPABILITIES.shareListings))
  // Kept locally rather than reloading the page, which would throw away
  // unsaved edits in the surrounding listing form.
  const [sharedWith, setSharedWith] = useState<Placement[]>(initialSharedWith)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [targetWebId, setTargetWebId] = useState<string>('')
  const [isWebPickerOpen, setIsWebPickerOpen] = useState(false)
  const [slug, setSlug] = useState<string>(() => generateSlug(listingTitle))
  const [categoryId, setCategoryId] = useState<string>('')
  const [categories, setCategories] = useState<
    Array<{ id: number; label: string }>
  >([])
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const placedWebIds = useMemo(() => {
    return new Set([currentWebId, ...sharedWith.map((p) => p.webId)])
  }, [currentWebId, sharedWith])

  const eligibleWebs = useMemo(() => {
    if (!webs) return []
    return webs.filter((w: any) => !placedWebIds.has(w.id))
  }, [webs, placedWebIds])

  const targetWeb = eligibleWebs.find((w: any) => String(w.id) === targetWebId)

  const handleTargetWebChange = (value: string) => {
    setIsWebPickerOpen(false)
    setTargetWebId(value)
    setCategoryId('')
    setCategories([])
  }

  useEffect(() => {
    if (!targetWebId) return
    const web = (webs ?? []).find((w: any) => String(w.id) === targetWebId)
    if (!web) return
    const controller = new AbortController()
    fetch(`/api/categories?web=${web.slug}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => setCategories(d?.data ?? []))
      .catch(() => {
        if (!controller.signal.aborted) {
          setCategories([])
        }
      })
    return () => {
      controller.abort()
    }
  }, [targetWebId, webs])

  if (!canShare) return null

  const openDialog = () => {
    setTargetWebId('')
    setSlug(generateSlug(listingTitle))
    setCategoryId('')
    setCategories([])
    setError(null)
    setIsDialogOpen(true)
  }

  const handleShare = async () => {
    setError(null)
    if (!targetWebId || !slug.trim()) {
      setError('Please pick a web and enter a slug first.')
      return
    }
    setIsWorking(true)
    try {
      const response = await fetch(`/api/listing/${listingId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webId: Number(targetWebId),
          slug: slug.trim(),
          ...(categoryId ? { categoryId: Number(categoryId) } : {}),
        }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        setError(
          body.error ?? "We couldn't share this listing. Please try again.",
        )
        return
      }
      const { placement } = await response.json()
      setSharedWith((current) => [...current, placement])
      setIsDialogOpen(false)
    } finally {
      setIsWorking(false)
    }
  }

  const handleDetach = async (webId: number, webTitle: string) => {
    if (
      !window.confirm(
        `Remove this listing from ${webTitle}? The listing stays alive in other webs.`,
      )
    ) {
      return
    }
    setIsWorking(true)
    try {
      const response = await fetch(
        `/api/listing/${listingId}/share?webId=${webId}`,
        { method: 'DELETE' },
      )
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        setError(
          body.error ??
            "We couldn't remove this listing from that web. Please try again.",
        )
        return
      }
      setSharedWith((current) => current.filter((p) => p.webId !== webId))
    } finally {
      setIsWorking(false)
    }
  }

  return (
    <div className="mt-8 rounded-md border border-gray-200 bg-gray-50 p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="font-semibold text-gray-900">Webs</h3>
        <span className="text-xs text-gray-500">
          Share this listing across multiple webs.
        </span>
      </div>

      {sharedWith.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-sm bg-white px-3 py-2 text-sm">
            <span>
              <span className="font-medium">{currentWebTitle}</span> · /
              {currentSlug}
            </span>
          </div>
          {sharedWith.map((p) => (
            <div
              key={p.webId}
              className="flex items-center justify-between rounded-sm bg-white px-3 py-2 text-sm"
            >
              <span>
                <span className="font-medium">{p.web.title}</span> · /{p.slug}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Stop sharing with ${p.web.title}`}
                disabled={isWorking}
                onClick={() => handleDetach(p.webId, p.web.title)}
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <HiTrash className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {error && !isDialogOpen && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}

      {eligibleWebs.length > 0 && (
        <Button
          type="button"
          variant="outline"
          className={sharedWith.length > 0 ? 'mt-4 bg-white' : 'bg-white'}
          onClick={openDialog}
        >
          Share to another web…
        </Button>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share to another web</DialogTitle>
            <DialogDescription>
              {listingTitle} will also appear in the web you pick. This happens
              straight away, separately from the listing&apos;s Update button.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="share-web">Web</Label>
              {/* Modal, or the dialog underneath swallows scrolling in the list */}
              <Popover
                modal
                open={isWebPickerOpen}
                onOpenChange={setIsWebPickerOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    id="share-web"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={isWebPickerOpen}
                    className="w-full justify-between font-normal"
                  >
                    <span className={cn(!targetWeb && 'text-muted-foreground')}>
                      {targetWeb?.title ?? 'Pick a web'}
                    </span>
                    <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="z-1001 w-(--radix-popover-trigger-width) p-0"
                >
                  <Command>
                    <CommandInput placeholder="Search webs…" />
                    <CommandList>
                      <CommandEmpty>No web found.</CommandEmpty>
                      {eligibleWebs.map((w: any) => (
                        <CommandItem
                          key={w.id}
                          value={`${w.title} ${w.id}`}
                          onSelect={() => handleTargetWebChange(String(w.id))}
                        >
                          <Check
                            className={cn(
                              'h-4 w-4',
                              String(w.id) === targetWebId
                                ? 'opacity-100'
                                : 'opacity-0',
                            )}
                          />
                          {w.title}
                        </CommandItem>
                      ))}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="share-slug">Address in that web</Label>
              <Input
                id="share-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="slug-in-this-web"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="share-category">Category</Label>
              <Select
                value={categoryId}
                onValueChange={setCategoryId}
                disabled={!targetWebId || categories.length === 0}
              >
                <SelectTrigger id="share-category">
                  <SelectValue
                    placeholder={
                      !targetWebId
                        ? 'Pick a web first'
                        : categories.length === 0
                          ? 'No categories'
                          : 'Pick a category'
                    }
                  />
                </SelectTrigger>
                <SelectContent className="z-1001">
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleShare}
              disabled={isWorking || !targetWebId || !slug.trim()}
            >
              Share
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
