import { memo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from '@auth-client'
import DeleteConfirmationDialog from '@components/admin/delete-confirmation-dialog'
import { Badge } from '@components/ui/badge'
import { Button } from '@components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@components/ui/table'
import useCancelInvite from '@hooks/web-access/useCancelInvite'
import useRemoveWebAccess from '@hooks/web-access/useRemoveWebAccess'

const columns = [
  {
    Header: 'Email',
    accessor: 'email',
  },
  {
    Header: 'Permissions',
    accessor: 'permissions',
  },
]

export type PendingInvite = {
  id: number
  email: string
  role: 'OWNER' | 'EDITOR'
}

const NO_INVITES: PendingInvite[] = []

type Props = {
  webAccess: any[]
  invites?: PendingInvite[]
  isOwner?: boolean
  webId?: number
  isInAdminSection?: boolean
}

const WebAccessTable = ({
  webAccess,
  invites = NO_INVITES,
  isOwner,
  webId,
  isInAdminSection = false,
}: Props) => {
  const router = useRouter()
  const { data: session } = useSession()
  const [
    isRemoveConfirmationDialogOpenWithUserEmail,
    setIsRemoveConfirmationDialogOpenWithUserEmail,
  ] = useState<{ userEmail: string }>()
  const { mutate: removeWebAccess } = useRemoveWebAccess()
  const { mutate: cancelInvite, isPending: isCancellingInvite } =
    useCancelInvite()

  const canManageTeam = isOwner || session?.user?.role === 'admin'
  const showActionsColumn =
    canManageTeam &&
    (invites.length > 0 || webAccess.some((p) => p.role !== 'OWNER'))

  const handleRemove = () => {
    if (!isRemoveConfirmationDialogOpenWithUserEmail) return
    const { userEmail } = isRemoveConfirmationDialogOpenWithUserEmail
    removeWebAccess({ userEmail, webId })
  }

  const handleRowClick = (userId: string) => {
    if (!isInAdminSection) {
      return
    }

    router.push(`/admin/users/${userId}`)
  }

  return (
    <>
      <div className="bg-card mb-8 overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {columns.map((column, index) => (
                <TableHead key={`heading-${index}`}>{column.Header}</TableHead>
              ))}
              {showActionsColumn && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {webAccess.map((webAccess) => {
              const webAccessKey = webAccess.owner
                ? `owner-${webAccess.id}`
                : `permission-${webAccess.id}`

              return (
                <TableRow
                  key={webAccessKey}
                  onClick={() => handleRowClick(webAccess.user.id)}
                  className={isInAdminSection ? 'cursor-pointer' : undefined}
                >
                  {columns.map((column, index) => {
                    if (column.accessor === 'email') {
                      const emailAddress = webAccess.email
                      const name = webAccess.user.name
                      return (
                        <TableCell key={`0-${index}`}>
                          <div className="flex flex-col">
                            {isInAdminSection ? (
                              <Link
                                href={`/admin/users/${webAccess.user.id}`}
                                className="w-fit font-semibold hover:underline"
                                // The row navigates too, which would undo opening in a new tab
                                onClick={(e) => e.stopPropagation()}
                              >
                                {name || '(No name)'}
                              </Link>
                            ) : (
                              <span className="font-semibold">{name}</span>
                            )}
                            <span>
                              {emailAddress}
                              {session?.user?.email === emailAddress &&
                                ' (You)'}
                            </span>
                          </div>
                        </TableCell>
                      )
                    }

                    if (column.accessor === 'permissions') {
                      if (webAccess.role === 'OWNER') {
                        return (
                          <TableCell key={`1-${index}`}>
                            <div className="flex gap-2">
                              <Badge>Owner</Badge>
                              {webAccess.user.role === 'admin' && (
                                <Badge variant="secondary">Admin</Badge>
                              )}
                            </div>
                          </TableCell>
                        )
                      }

                      return (
                        <TableCell key={`2-${index}`}>
                          <div className="flex gap-2">
                            <Badge variant="secondary">Editor</Badge>
                            {webAccess.user.role === 'admin' && (
                              <Badge variant="secondary">Admin</Badge>
                            )}
                          </div>
                        </TableCell>
                      )
                    }
                  })}

                  {showActionsColumn && (
                    <TableCell>
                      {canManageTeam &&
                        session?.user?.email !== webAccess.email &&
                        webAccess.role !== 'OWNER' && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              setIsRemoveConfirmationDialogOpenWithUserEmail({
                                userEmail: webAccess.email,
                              })
                            }}
                          >
                            Remove
                          </Button>
                        )}
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
            {invites.map((invite) => (
              <TableRow key={`invite-${invite.id}`}>
                <TableCell>{invite.email}</TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Badge
                      variant={
                        invite.role === 'OWNER' ? 'default' : 'secondary'
                      }
                    >
                      {invite.role === 'OWNER' ? 'Owner' : 'Editor'}
                    </Badge>
                    <Badge variant="secondary">Invite pending</Badge>
                  </div>
                </TableCell>
                {showActionsColumn && (
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isCancellingInvite}
                      onClick={() =>
                        cancelInvite({ email: invite.email, webId })
                      }
                    >
                      Cancel invite
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <DeleteConfirmationDialog
        isOpen={!!isRemoveConfirmationDialogOpenWithUserEmail}
        onClose={() =>
          setIsRemoveConfirmationDialogOpenWithUserEmail(undefined)
        }
        handleRemove={handleRemove}
        description="Are you sure you want to remove this person from your team? They will lose access to your web."
        buttonLabel="Yes, remove them"
      />
    </>
  )
}

export default memo(WebAccessTable)
