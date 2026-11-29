import { tUi } from "$/i18n";
import { LayerRole, type PhaseManager } from "$/managers/phase/phase-manager";
import { Button, Checkbox, Combobox, FontRole, Text, TextVariant } from "@xprite/ui";
import { RASTER_SCALE } from "@xprite/ui/canvas";

import styles from "$/components/phase/phase.module.css";

const ROLE_COMBOBOX_WIDTH = 75;

export function PhaseLayerRoles({
  manager,
  disabled,
}: {
  manager: PhaseManager;
  disabled: boolean;
}) {
  return (
    <div className={styles.layerRoles}>
      <div className={styles.layerRolesHeader}>
        <Text variant={TextVariant.Inline} scale={RASTER_SCALE}>
          {tUi("phase.roles.summary", { value1: manager.layerRoleItems.length })}
        </Text>
        <Button
          text={tUi("phase.roles.autoDetect")}
          font={FontRole.Compact}
          part="button_normal"
          hotPart="button_hot"
          disabled={disabled}
          onClick={manager.resetLayerRoles}
        />
      </div>
      <div className={styles.layerRoleList}>
        {manager.layerRoleItems.map((item) => (
          <div key={item.id} className={styles.layerRoleRow}>
            <Checkbox
              label=""
              checked={item.included}
              disabled={disabled}
              aria-label={tUi("phase.roles.includeLayer", { value1: item.name })}
              onCheckedChange={(checked) => manager.setLayerIncluded(item.id, checked)}
            />
            <span className={styles.layerRoleName} title={item.name}>
              <Text variant={TextVariant.Inline} scale={RASTER_SCALE}>
                {item.name}
              </Text>
            </span>
            <div className={styles.layerRoleSelect}>
              <Combobox
                pixelWidth={ROLE_COMBOBOX_WIDTH}
                value={item.role}
                options={manager.roleChoices}
                disabled={disabled || !item.included}
                aria-label={tUi("phase.roles.roleFor", { value1: item.name })}
                onValueChange={(value) => manager.setLayerRole(item.id, value as LayerRole)}
              />
            </div>
            <Checkbox
              label={tUi("phase.roles.grounded")}
              checked={item.grounded}
              disabled={disabled || !item.included || !item.canGround}
              onCheckedChange={(checked) => manager.setLayerGrounded(item.id, checked)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
