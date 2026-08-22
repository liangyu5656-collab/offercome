$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$startup = [Environment]::GetFolderPath('Startup')
$node = (Get-Command node.exe).Source
$content = "Option Explicit`r`nDim shell`r`nSet shell = CreateObject(""WScript.Shell"")`r`nDo`r`n  shell.CurrentDirectory = ""$dir""`r`n  shell.Run ""cmd /c $node server.js > server.log 2>&1"", 0, True`r`n  WScript.Sleep 2000`r`nLoop`r`n"
Set-Content -LiteralPath (Join-Path $startup 'OffercomeServer.vbs') -Value $content -Encoding ASCII
