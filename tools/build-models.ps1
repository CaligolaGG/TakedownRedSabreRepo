# Makes the package with our own models (tools\models.py) for the editor and puts them into the map maker. Needed once, and after a change to a model.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $file = "$root\editor\TakedownGame\Content\TDXModels.upk"
python "$PSScriptRoot\models.py" --source; if ($LASTEXITCODE) { throw 'Drawing the models failed' }
# The editor won't save over a package it has partly loaded, so the old one goes aside. It comes back if anything fails.
$aside = "$root\work\TDXModels-old.upk"; if (Test-Path $file) { Move-Item $file $aside -Force }
trap { if (Test-Path $aside) { Move-Item $aside $file -Force; 'The old models are back in place.' }; break }
powershell -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\build-in-editor.ps1" -CommandFile "$root\work\models-build.txt" -OpenMap "$root\editor\TakedownGame\Content\Maps\TDX_TemplateCoop.umap" -OutputFile $file | Select-String '^(SAVED|NOT SAVED|ERROR)' | ForEach-Object { $_.Line }
# The editor notes new models in a journal for the developers' database. If it stays, every later start stops at a warning about that database.
Remove-Item "$root\editor\TakedownGame\Content\GameAssetDatabase.journal" -ErrorAction SilentlyContinue
if (-not (Test-Path $file)) { throw 'The editor did not make the models' }
python "$PSScriptRoot\models.py" --finish; if ($LASTEXITCODE) { throw 'Finishing the models failed' }
Remove-Item $aside -ErrorAction SilentlyContinue
if (Test-Path "$root\mapmaker\web\assets\assets.json") { python "$PSScriptRoot\models.py"; if ($LASTEXITCODE) { throw 'Adding the models to the map maker failed' } }
