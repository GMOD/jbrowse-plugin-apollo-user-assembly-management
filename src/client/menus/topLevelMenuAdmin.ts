import type {
  AbstractMenuManager,
  AbstractSessionModel,
} from '@jbrowse/core/util'
import LockPersonIcon from '@mui/icons-material/LockPerson'

import { AssemblyGrantsDialog } from '../components'

export function addAssemblyGrantsAdminMenu(rootModel: AbstractMenuManager) {
  rootModel.appendToSubMenu(['Apollo', 'Admin'], {
    label: 'Assembly Access',
    icon: LockPersonIcon,
    onClick: (session: AbstractSessionModel) => {
      session.queueDialog((doneCallback) => [
        AssemblyGrantsDialog,
        {
          session,
          handleClose: () => {
            doneCallback()
          },
        },
      ])
    },
  })
}
