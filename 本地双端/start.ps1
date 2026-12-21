$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$url='http://127.0.0.1:3190'
function Test-BailangLocal {
 try { $result=Invoke-RestMethod -Uri "$url/api/health" -TimeoutSec 2;return ($result.ok -and $result.storage -eq 'local' -and $result.templates -gt 0) }
 catch {return $false}
}
if (!(Test-BailangLocal)) {
 $node=(Get-Command node.exe).Source
 $server=Start-Process -FilePath $node -ArgumentList '--no-warnings','server.mjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardError "$PSScriptRoot\error.log" -RedirectStandardOutput "$PSScriptRoot\service.log"
 for($i=0;$i -lt 12;$i++){
  Start-Sleep -Milliseconds 400
  if($server.HasExited){throw 'Startup failed. See error.log'}
  if(Test-BailangLocal){break}
 }
 if(!(Test-BailangLocal)){throw 'Startup timeout'}
}
Start-Process -FilePath $url -WindowStyle Hidden
