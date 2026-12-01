param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('start', 'stop')]
  [string]$Action
)

Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class KeySender {
  [DllImport("user32.dll", SetLastError = true)]
  public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
  public const uint KEYEVENTF_KEYUP = 0x0002;
  public const byte VK_LWIN = 0x5B;
  public const byte VK_MENU = 0x12;
  public const byte VK_R = 0x52;
  public static void Press(byte key) { keybd_event(key, 0, 0, UIntPtr.Zero); }
  public static void Release(byte key) { keybd_event(key, 0, KEYEVENTF_KEYUP, UIntPtr.Zero); }
}
'@

# Xbox Game Bar recording shortcut: Win+Alt+R.
[KeySender]::Press([KeySender]::VK_LWIN)
[KeySender]::Press([KeySender]::VK_MENU)
[KeySender]::Press([KeySender]::VK_R)
[KeySender]::Release([KeySender]::VK_R)
[KeySender]::Release([KeySender]::VK_MENU)
[KeySender]::Release([KeySender]::VK_LWIN)
