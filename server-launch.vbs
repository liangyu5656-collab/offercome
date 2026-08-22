Option Explicit
Dim shell, fso, dir, cmd
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
cmd = "cmd /c D:\node.exe server.js > server.log 2>&1"
Do
  shell.CurrentDirectory = dir
  shell.Run cmd, 0, True
  WScript.Sleep 2000
Loop
