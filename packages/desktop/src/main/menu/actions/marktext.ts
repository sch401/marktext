import { BrowserWindow, Menu, ipcMain, net, shell } from 'electron'
import { COMMANDS } from '../../commands'
import type { CommandManager } from '../../commands'
import { isOsx } from '../../config'

let runningUpdate = false

// Only the upstream release page can offer an official build. It must never replace this local app.
ipcMain.on('mt::NEED_UPDATE', (_event, { needUpdate }: { needUpdate: boolean }) => {
  if (needUpdate) void shell.openExternal('https://github.com/marktext/marktext/releases/latest')
})

ipcMain.on('mt::check-for-update', (e) => {
  const senderWin = BrowserWindow.fromWebContents(e.sender)
  checkUpdates(senderWin)
})


export const userSetting = (): void => {
  ipcMain.emit('app-create-settings-window')
}

export const checkUpdates = async(win: BrowserWindow | null): Promise<void> => {
  if (runningUpdate || !win || win.isDestroyed()) return
  runningUpdate = true
  try {
    const response = await net.fetch('https://api.github.com/repos/marktext/marktext/releases/latest', {
      signal: AbortSignal.timeout(15000)
    })
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`)
    const release = await response.json() as { tag_name: string }
    if (win.isDestroyed()) return
    const version = release.tag_name.replace(/^v/, '')
    if (version.localeCompare(MARKTEXT_VERSION, 'en', { numeric: true }) > 0) {
      win.webContents.send(
        'mt::UPDATE_AVAILABLE',
        `Official MarkText ${release.tag_name} is available. Open its release page?`
      )
    } else {
      win.webContents.send('mt::UPDATE_NOT_AVAILABLE', `Latest official release: ${release.tag_name}`)
    }
  } catch (error) {
    if (!win.isDestroyed()) win.webContents.send('mt::UPDATE_ERROR', String(error))
  } finally {
    runningUpdate = false
  }
}

export const osxHide = (): void => {
  if (isOsx) {
    Menu.sendActionToFirstResponder('hide:')
  }
}

export const osxHideAll = (): void => {
  if (isOsx) {
    Menu.sendActionToFirstResponder('hideOtherApplications:')
  }
}

export const osxShowAll = (): void => {
  if (isOsx) {
    Menu.sendActionToFirstResponder('unhideAllApplications:')
  }
}


export const loadMarktextCommands = (commandManager: CommandManager): void => {
  commandManager.add(COMMANDS.MT_HIDE, osxHide)
  commandManager.add(COMMANDS.MT_HIDE_OTHERS, osxHideAll)
}
