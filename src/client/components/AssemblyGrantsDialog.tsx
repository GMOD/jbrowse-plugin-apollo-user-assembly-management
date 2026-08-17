/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-misused-promises */
import type { BaseInternetAccountModel } from '@jbrowse/core/pluggableElementTypes'
import type { AbstractSessionModel } from '@jbrowse/core/util'
import { getRoot } from '@jbrowse/mobx-state-tree'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import {
  Button,
  Checkbox,
  DialogActions,
  DialogContent,
  DialogContentText,
  FormControlLabel,
  ListItemText,
  MenuItem,
  Select,
  type SelectChangeEvent,
} from '@mui/material'
import {
  DataGrid,
  GridActionsCellItem,
  type GridColDef,
  type GridRowParams,
} from '@mui/x-data-grid'
import React, { useEffect, useState } from 'react'

import {
  type ApolloInternetAccountLike,
  isApolloInternetAccount,
} from '../types'
import { createFetchErrorMessage } from '../util'

import { Dialog } from './Dialog'

const USERS_PATH = 'plugin-routes/apollo-user-assembly-management/users'
const GRANTS_PATH = 'plugin-routes/apollo-user-assembly-management/grants'
/** Core endpoint, not under `plugin-routes` — for an admin it returns every assembly. */
const ASSEMBLIES_PATH = 'assemblies'

interface ManagedUser {
  _id: string
  username: string
  email: string
  role: string
}

interface AssemblySummary {
  _id: string
  name: string
  displayName?: string
}

/** `'*'` grants every assembly; a `string[]` holds granted assembly `_id`s. */
type AssemblyGrant = '*' | string[]

interface Grant {
  _id: string
  email: string
  assemblies: AssemblyGrant
}

interface AssemblyGrantsDialogProps {
  session: AbstractSessionModel
  handleClose(): void
}

function assemblyLabel(assembly: AssemblySummary): string {
  return assembly.displayName ?? assembly.name
}

export function AssemblyGrantsDialog({
  handleClose,
  session,
}: AssemblyGrantsDialogProps) {
  const { internetAccounts } = getRoot<{
    internetAccounts: BaseInternetAccountModel[]
  }>(session)
  const apolloInternetAccounts: ApolloInternetAccountLike[] = internetAccounts
    .filter((ia) => isApolloInternetAccount(ia))
    .filter((ia) => ia.role === 'admin')
  if (apolloInternetAccounts.length === 0) {
    throw new Error('No Apollo internet account with an admin role found')
  }

  const [errorMessage, setErrorMessage] = useState('')
  const [selectedInternetAccount, setSelectedInternetAccount] = useState(
    apolloInternetAccounts[0],
  )
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [assemblies, setAssemblies] = useState<AssemblySummary[]>([])
  const [grants, setGrants] = useState<Grant[]>([])

  // Add-grant form state
  const [newEmail, setNewEmail] = useState('')
  const [newAllAssemblies, setNewAllAssemblies] = useState(false)
  const [newAssemblyIds, setNewAssemblyIds] = useState<string[]>([])

  // Edit-grant form state; `editingEmail` is unset when no row is being edited
  const [editingEmail, setEditingEmail] = useState<string | undefined>()
  const [editAllAssemblies, setEditAllAssemblies] = useState(false)
  const [editAssemblyIds, setEditAssemblyIds] = useState<string[]>([])

  function getFetcherFor(path: string) {
    const { baseURL } = selectedInternetAccount
    const uri = new URL(path, baseURL).href
    return {
      uri,
      apolloFetch: selectedInternetAccount.getFetcher({
        locationType: 'UriLocation',
        uri,
      }),
    }
  }

  useEffect(() => {
    async function loadUsers() {
      const { uri, apolloFetch } = getFetcherFor(USERS_PATH)
      const response = await apolloFetch(uri, { method: 'GET' })
      if (!response.ok) {
        setErrorMessage(
          await createFetchErrorMessage(response, 'Error when getting users'),
        )
        return
      }
      setUsers((await response.json()) as ManagedUser[])
    }
    async function loadAssemblies() {
      const { uri, apolloFetch } = getFetcherFor(ASSEMBLIES_PATH)
      const response = await apolloFetch(uri, { method: 'GET' })
      if (!response.ok) {
        setErrorMessage(
          await createFetchErrorMessage(
            response,
            'Error when getting assemblies',
          ),
        )
        return
      }
      setAssemblies((await response.json()) as AssemblySummary[])
    }
    async function loadGrants() {
      const { uri, apolloFetch } = getFetcherFor(GRANTS_PATH)
      const response = await apolloFetch(uri, { method: 'GET' })
      if (!response.ok) {
        setErrorMessage(
          await createFetchErrorMessage(response, 'Error when getting grants'),
        )
        return
      }
      setGrants((await response.json()) as Grant[])
    }
    loadUsers().catch((error: unknown) => {
      setErrorMessage(String(error))
    })
    loadAssemblies().catch((error: unknown) => {
      setErrorMessage(String(error))
    })
    loadGrants().catch((error: unknown) => {
      setErrorMessage(String(error))
    })
  }, [selectedInternetAccount])

  async function addGrant() {
    const assemblyGrant: AssemblyGrant = newAllAssemblies ? '*' : newAssemblyIds
    const { uri, apolloFetch } = getFetcherFor(GRANTS_PATH)
    const response = await apolloFetch(uri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: newEmail, assemblies: assemblyGrant }),
    })
    if (!response.ok) {
      setErrorMessage(
        await createFetchErrorMessage(response, 'Error when adding grant'),
      )
      return
    }
    const created = (await response.json()) as Grant
    setGrants((prevGrants) => [...prevGrants, created])
    setNewEmail('')
    setNewAllAssemblies(false)
    setNewAssemblyIds([])
  }

  function startEditingGrant(grant: Grant) {
    setEditingEmail(grant.email)
    setEditAllAssemblies(grant.assemblies === '*')
    setEditAssemblyIds(grant.assemblies === '*' ? [] : grant.assemblies)
  }

  async function saveEditedGrant() {
    if (!editingEmail) {
      return
    }
    const assemblyGrant: AssemblyGrant = editAllAssemblies
      ? '*'
      : editAssemblyIds
    const { uri, apolloFetch } = getFetcherFor(GRANTS_PATH)
    const response = await apolloFetch(uri, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: editingEmail, assemblies: assemblyGrant }),
    })
    if (!response.ok) {
      setErrorMessage(
        await createFetchErrorMessage(response, 'Error when updating grant'),
      )
      return
    }
    setGrants((prevGrants) =>
      prevGrants.map((grant) =>
        grant.email === editingEmail
          ? { ...grant, assemblies: assemblyGrant }
          : grant,
      ),
    )
    setEditingEmail(undefined)
  }

  async function revokeGrant(email: string) {
    const { uri, apolloFetch } = getFetcherFor(
      `${GRANTS_PATH}?email=${encodeURIComponent(email)}`,
    )
    const response = await apolloFetch(uri, { method: 'DELETE' })
    if (!response.ok) {
      setErrorMessage(
        await createFetchErrorMessage(response, 'Error when revoking access'),
      )
      return
    }
    setGrants((prevGrants) => prevGrants.filter((g) => g.email !== email))
  }

  function handleChangeInternetAccount(e: SelectChangeEvent) {
    const newlySelectedInternetAccount = apolloInternetAccounts.find(
      (ia) => ia.internetAccountId === e.target.value,
    )
    if (!newlySelectedInternetAccount) {
      throw new Error(
        `Could not find internetAccount with ID "${e.target.value}"`,
      )
    }
    setSelectedInternetAccount(newlySelectedInternetAccount)
  }

  function renderAssemblies(assemblyGrant: AssemblyGrant): string {
    if (assemblyGrant === '*') {
      return 'All assemblies'
    }
    if (assemblyGrant.length === 0) {
      return 'No access'
    }
    return assemblyGrant
      .map((id) => {
        const assembly = assemblies.find((a) => a._id === id)
        return assembly ? assemblyLabel(assembly) : `${id} (not found)`
      })
      .join(', ')
  }

  const usersWithoutGrant = users.filter(
    (user) => !grants.some((grant) => grant.email === user.email),
  )

  const gridColumns: GridColDef[] = [
    {
      field: 'user',
      headerName: 'User',
      width: 220,
      valueGetter: (_value, row: Grant) => {
        const user = users.find((u) => u.email === row.email)
        return user ? `${user.username} (${user.email})` : row.email
      },
    },
    {
      field: 'assemblies',
      headerName: 'Assemblies',
      width: 320,
      flex: 1,
      valueGetter: (_value, row: Grant) => renderAssemblies(row.assemblies),
    },
    {
      field: 'actions',
      type: 'actions',
      getActions: (params: GridRowParams<Grant>) => [
        <GridActionsCellItem
          key={`edit-${params.id}`}
          icon={<EditIcon />}
          onClick={() => {
            startEditingGrant(params.row)
          }}
          label="Edit"
        />,
        <GridActionsCellItem
          key={`revoke-${params.id}`}
          icon={<DeleteIcon />}
          onClick={async () => {
            if (
              globalThis.confirm(`Revoke all access for ${params.row.email}?`)
            ) {
              await revokeGrant(params.row.email)
            }
          }}
          label="Revoke"
        />,
      ],
    },
  ]

  return (
    <Dialog
      open
      fullScreen
      title="Assembly access"
      handleClose={handleClose}
      data-testid="assembly-grants-dialog"
    >
      <DialogContent>
        {apolloInternetAccounts.length > 1 ? (
          <>
            <DialogContentText>Select account</DialogContentText>
            <Select
              value={selectedInternetAccount.internetAccountId}
              onChange={handleChangeInternetAccount}
            >
              {apolloInternetAccounts.map((option) => (
                <MenuItem key={option.id} value={option.internetAccountId}>
                  {option.name}
                </MenuItem>
              ))}
            </Select>
          </>
        ) : null}
        <DialogContentText>
          Grant existing users access to specific assemblies. A user with no
          grant here has no assembly access at all.
        </DialogContentText>
        {editingEmail ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              gap: 16,
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <DialogContentText>
              Editing grant for {editingEmail}
            </DialogContentText>
            <FormControlLabel
              control={
                <Checkbox
                  checked={editAllAssemblies}
                  onChange={(e) => {
                    setEditAllAssemblies(e.target.checked)
                  }}
                />
              }
              label="All assemblies"
            />
            <Select
              size="small"
              multiple
              disabled={editAllAssemblies}
              value={editAssemblyIds}
              onChange={(e) => {
                setEditAssemblyIds(e.target.value as string[])
              }}
              renderValue={(selected) =>
                selected
                  .map((id) => {
                    const assembly = assemblies.find((a) => a._id === id)
                    return assembly ? assemblyLabel(assembly) : id
                  })
                  .join(', ')
              }
              style={{ minWidth: 200 }}
            >
              {assemblies.map((assembly) => (
                <MenuItem key={assembly._id} value={assembly._id}>
                  <Checkbox checked={editAssemblyIds.includes(assembly._id)} />
                  <ListItemText primary={assemblyLabel(assembly)} />
                </MenuItem>
              ))}
            </Select>
            <Button variant="outlined" onClick={saveEditedGrant}>
              Save changes
            </Button>
            <Button
              variant="text"
              onClick={() => {
                setEditingEmail(undefined)
              }}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              gap: 16,
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <Select
              size="small"
              displayEmpty
              value={newEmail}
              onChange={(e) => {
                setNewEmail(e.target.value)
              }}
              style={{ minWidth: 200 }}
            >
              <MenuItem value="">
                <em>Select a user</em>
              </MenuItem>
              {usersWithoutGrant.map((user) => (
                <MenuItem key={user._id} value={user.email}>
                  {user.username} ({user.email})
                </MenuItem>
              ))}
            </Select>
            <FormControlLabel
              control={
                <Checkbox
                  checked={newAllAssemblies}
                  onChange={(e) => {
                    setNewAllAssemblies(e.target.checked)
                  }}
                />
              }
              label="All assemblies"
            />
            <Select
              size="small"
              multiple
              disabled={newAllAssemblies}
              value={newAssemblyIds}
              onChange={(e) => {
                setNewAssemblyIds(e.target.value as string[])
              }}
              renderValue={(selected) =>
                selected.length === 0
                  ? 'No assemblies selected'
                  : selected
                      .map((id) => {
                        const assembly = assemblies.find((a) => a._id === id)
                        return assembly ? assemblyLabel(assembly) : id
                      })
                      .join(', ')
              }
              style={{ minWidth: 200 }}
            >
              {assemblies.map((assembly) => (
                <MenuItem key={assembly._id} value={assembly._id}>
                  <Checkbox checked={newAssemblyIds.includes(assembly._id)} />
                  <ListItemText primary={assemblyLabel(assembly)} />
                </MenuItem>
              ))}
            </Select>
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              disabled={!newEmail}
              onClick={addGrant}
            >
              Add grant
            </Button>
          </div>
        )}
        <div style={{ height: '100%', width: '100%' }}>
          <DataGrid
            pagination
            rows={grants}
            columns={gridColumns}
            getRowId={(row: Grant) => row._id}
            showToolbar
            getRowHeight={() => 'auto'}
          />
        </div>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" type="submit" onClick={handleClose}>
          Close
        </Button>
      </DialogActions>
      {errorMessage ? (
        <DialogContent>
          <DialogContentText color="error">{errorMessage}</DialogContentText>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}
