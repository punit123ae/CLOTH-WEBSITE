param(
  [Parameter(Mandatory)][string]$Python,
  [Parameter(Mandatory)][string]$Config,
  [Parameter(Mandatory)][System.Management.Automation.PSCredential]$RunAs
)
$ErrorActionPreference = 'Stop'
$pythonPath = (Resolve-Path -LiteralPath $Python).ProviderPath
$configPath = (Resolve-Path -LiteralPath $Config).ProviderPath
$runner = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'studio-runner.py')).ProviderPath
$action = New-ScheduledTaskAction -Execute $pythonPath -Argument ('-I "{0}" --config "{1}"' -f $runner, $configPath)
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 2) -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName 'FORM FOUR AI Studio' -Action $action -Trigger $trigger -Settings $settings -User $RunAs.UserName -Password $RunAs.GetNetworkCredential().Password -RunLevel Limited
