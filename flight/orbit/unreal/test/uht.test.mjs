// The header reader that stands in for Unreal's own (mock/uht.mjs): the plugin's and the project's files pass it, and each
// thing it is there to refuse is refused. MIT.
//
//     node --test flight/orbit/unreal/test/uht.test.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { check, module } from '../mock/uht.mjs';

const UNREAL = join(dirname(fileURLToPath(import.meta.url)), '..');

test('the plugin and the project pass, and every class is seen', () => {
  const { wrong, made } = module(join(UNREAL, 'RunwayToRing'));
  assert.deepEqual(wrong, []);
  const names = made.flatMap((m) => m.classes.map((c) => c.name)).sort();
  assert.deepEqual(names, ['ARtrCraft', 'ARtrEarth', 'ARtrGameMode', 'ARtrHud', 'ARtrPlayerController', 'ARtrRing', 'URtrEffects', 'URtrFlyCommandlet', 'URtrPaint', 'URtrSim']);
  assert.deepEqual(module(join(UNREAL, 'Project')).wrong, []);
});

const GOOD = `#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Thing.generated.h"

UCLASS()
class X_API AThing : public AActor
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "X")
	bool bGood = true;

	UPROPERTY()
	TArray<TObjectPtr<UObject>> Things;

	UFUNCTION(BlueprintCallable, Category = "X")
	bool Do(FName What, const FString& How);
};
`;
const spoilt = (from, to) => { assert.ok(GOOD.includes(from), from); return check('Thing.h', GOOD.replace(from, to)).wrong.join('\n'); };

test('a good header passes', () => assert.deepEqual(check('Thing.h', GOOD).wrong, []));

test('what the real tool would refuse is refused', () => {
  assert.match(spoilt('#include "Thing.generated.h"\n', ''), /no #include "Thing\.generated\.h"/);
  assert.match(spoilt('#include "Thing.generated.h"\n', '#include "Thing.generated.h"\n#include "Other.h"\n'), /must be the last/);
  assert.match(spoilt('\tGENERATED_BODY()\n', ''), /GENERATED_BODY/);
  assert.match(spoilt('AThing', 'UThing'), /one letter does not go/);
  assert.match(spoilt('AThing', 'Thing'), /neither U nor A/);
  assert.match(spoilt('TArray<TObjectPtr<UObject>>', 'std::vector<int>'), /no kind of property/);
  assert.match(spoilt('TArray<TObjectPtr<UObject>>', 'UObject*'), /no kind of property/);
  assert.match(spoilt('bGood', 'Good'), /does not begin with b/);
  assert.match(spoilt('public:\n', 'private:\n'), /a Blueprint is to read it/);
  assert.match(spoilt(', Category = "X")\n\tbool bGood', ')\n\tbool bGood'), /in no Category/);
  assert.match(spoilt('FName What', 'std::string What'), /which a Blueprint cannot/);
  assert.match(spoilt('\tUPROPERTY()', '#if WITH_EDITOR\n\tUPROPERTY()'), /inside #if/);
  assert.match(spoilt('"X")\n\tbool bGood', '"X")   // \u00b0\n\tbool bGood'), /not plain ASCII/);
});

test('the keys the engine must have are the ones the bridge names', () => {
  const rows = [...readFileSync(join(UNREAL, 'RunwayToRing/Source/RunwayToRing/Private/Bridge/Keys.cpp'), 'utf8').matchAll(/\{(?:Press|Axis)::\w+, "(\w+)"/g)].map((m) => m[1]);
  const known = new Set([...readFileSync(join(UNREAL, 'RunwayToRing/Source/RunwayToRing/Private/RtrPlayerController.cpp'), 'utf8').matchAll(/RTR_KEY\((\w+)\)/g)].map((m) => m[1]));
  assert.ok(rows.length > 70);
  for (const k of rows) assert.ok(known.has(k), `${k} is in Keys.cpp and not in RtrPlayerController.cpp`);
});
