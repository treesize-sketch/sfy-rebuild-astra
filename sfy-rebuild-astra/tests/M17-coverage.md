# Equipment regression coverage

The original home and bodyweight defaults remain on applyEquipmentTier for legacy sessions. For new prescriptions use equipClassic, which applies the approved lesson 25c progression. Call advanceAfterSave only after a successful save. Hinge progress remains separate. No new workout fields or changes to the authored response cache.

The unmodified fullGymMoreDetail.main.json pins 947 original cards. equipmentSwapFaces.test.ts additionally checks each of M04's three remaining-set cards (950 total). It verifies the original Side Hip Lift and Suitcase Carry detail text on their card faces and requires no duplicate detail bullets.

The exercise-level tests in equipmentSwapsDerek.test.ts run against the legacy adapter. tests/equipmentPrescription.test.ts verifies cache reuse, both hip-thrust tracks, saved passes and plurals. No automatic substitution grants a missing clip a place in the manual menu.

Remaining reference screen assertions in equipmentSwapsDerek.test.ts:

- Lines 211–274 require the M44 reveal and M45 Week 1 email. Retain the reference assertions for legacy previews and check new prescriptions separately.
- Lines 276–286 require the M27 workout page. Check that it consumes cachedClassic before equipClassic and never stores equipment output as the authored response.
