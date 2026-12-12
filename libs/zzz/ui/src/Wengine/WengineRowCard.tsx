import { ImgIcon } from "@genshin-optimizer/common/ui";
import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from "@genshin-optimizer/common/util";
import { specialtyDefIcon } from "@genshin-optimizer/zzz/assets/common";
import {
  wengineAsset,
  wenginePhaseIcon,
} from "@genshin-optimizer/zzz/assets/wengines";
import type { StatKey, WengineKey } from "@genshin-optimizer/zzz/consts";
import { rarityColor } from "@genshin-optimizer/zzz/consts";
import { useDatabaseContext, useWengine } from "@genshin-optimizer/zzz/db-ui";
import { getWengineStat, getWengineStats } from "@genshin-optimizer/zzz/stats";
import { Box, Typography } from "@mui/material";
import { memo } from "react";
import { StatDisplay } from "../Character/StatDisplay";
import { InventoryActions } from "../Components/InventoryActions";
import { ZCard } from "../Components/ZCard";

export const WENGINE_ROW_CARD_HEIGHT_PX = 132;

/**
 * Compact horizontal W-Engine card for the inventory grid.
 * Keeps the actions of the full card (equip, lock, edit) at about a third of its height.
 */
export const WengineRowCard = memo(function WengineRowCard({
  wengineId,
  labels,
  onEdit,
}: {
  labels: {
    names: Record<WengineKey, string>;
    location: string;
    edit: string;
    locked: string;
    unlocked: string;
  };
  wengineId: string;
  onEdit?: (id: string) => void;
}) {
  const { database } = useDatabaseContext();
  const wengine = useWengine(wengineId);
  if (!wengine?.key) return null;
  const { key, level, phase, modification, location, lock } = wengine;
  const wengineStat = getWengineStat(key);
  const wengineStats = getWengineStats(key, level, phase, modification);
  const mainKey = wengineStat.base_statkey;
  const subKey = wengineStat.second_statkey;
  const color = rarityColor[wengineStat.rarity];
  return (
    <ZCard
      bgt="dark"
      sx={{
        height: WENGINE_ROW_CARD_HEIGHT_PX,
        p: 1,
        display: "grid",
        gridTemplateColumns: "96px minmax(0, 1fr)",
        columnGap: 1.25,
      }}
    >
      {/* Art with level */}
      <Box
        sx={(theme) => ({
          position: "relative",
          width: 96,
          height: "100%",
          borderRadius: 1,
          bgcolor: "contentLight.main",
          borderBottom: `3px solid ${theme.palette[color].main}`,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        })}
      >
        <Box
          component="img"
          alt=""
          src={wengineAsset(key, "icon")}
          loading="lazy"
          decoding="async"
          sx={{ width: "100%", aspectRatio: "1", display: "block" }}
        />
        <Typography
          component="span"
          sx={{
            position: "absolute",
            left: 4,
            top: 4,
            px: 0.75,
            borderRadius: 999,
            bgcolor: "rgba(0,0,0,0.85)",
            fontSize: 12,
            fontWeight: 700,
            lineHeight: "18px",
          }}
        >
          Lv.{level}
        </Typography>
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            minWidth: 0,
          }}
        >
          <ImgIcon size={1.5} src={specialtyDefIcon(wengineStat.type)} />
          <Typography
            noWrap
            variant="subtitle2"
            sx={{ fontWeight: "bold", minWidth: 0, flexGrow: 1 }}
          >
            {labels.names[key]}
          </Typography>
          <Box
            component="img"
            loading="lazy"
            decoding="async"
            alt={`P${phase}`}
            src={wenginePhaseIcon(`p${phase}`)}
            sx={{
              height: 16,
              width: 44,
              flexShrink: 0,
              objectFit: "contain",
            }}
          />
        </Box>
        <StatRow
          statKey={mainKey}
          value={wengineStats[mainKey]}
          color={`${color}.main`}
          bold
        />
        {subKey && <StatRow statKey={subKey} value={wengineStats[subKey]} />}
        <InventoryActions
          location={location}
          locationLabel={`${labels.location} ${labels.names[key]}`}
          setLocation={(location) =>
            database.wengines.set(wengineId, { location })
          }
          lock={lock}
          onLockToggle={() =>
            database.wengines.set(wengineId, ({ lock }) => ({ lock: !lock }))
          }
          onEdit={onEdit && (() => onEdit(wengineId))}
          labels={labels}
        />
      </Box>
    </ZCard>
  );
});

function StatRow({
  statKey,
  value,
  color,
  bold,
}: {
  statKey: StatKey;
  value: number;
  color?: string;
  bold?: boolean;
}) {
  return (
    <Typography
      variant="body2"
      component="div"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        color,
        fontWeight: bold ? "bold" : 500,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          flexGrow: 1,
          minWidth: 0,
          overflow: "hidden",
          whiteSpace: "nowrap",
        }}
      >
        <StatDisplay statKey={statKey} />
      </Box>
      <span>
        {toPercent(value, statKey).toFixed(statKeyToFixed(statKey))}
        {getUnitStr(statKey)}
      </span>
    </Typography>
  );
}
