package com.sonicarcanum.pro.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sonicarcanum.pro.data.GameCatalog
import com.sonicarcanum.pro.model.EquipSlot
import com.sonicarcanum.pro.model.GameRoute
import com.sonicarcanum.pro.model.HeroClassId
import com.sonicarcanum.pro.model.SkillCategory
import com.sonicarcanum.pro.model.SkillRarity
import com.sonicarcanum.pro.ui.GameUiState
import com.sonicarcanum.pro.ui.GameViewModel
import com.sonicarcanum.pro.ui.HubOverlayTab
import com.sonicarcanum.pro.ui.components.HeroAvatar
import com.sonicarcanum.pro.ui.components.ScreenTopBar
import com.sonicarcanum.pro.ui.components.StanceCharacterCanvas
import com.sonicarcanum.pro.ui.components.ToastBanner
import com.sonicarcanum.pro.ui.theme.AmberPrimary
import com.sonicarcanum.pro.ui.theme.CyanAccent
import com.sonicarcanum.pro.ui.theme.EmeraldLock
import com.sonicarcanum.pro.ui.theme.LabBg
import com.sonicarcanum.pro.ui.theme.LabBorder
import com.sonicarcanum.pro.ui.theme.LabSurface
import com.sonicarcanum.pro.ui.theme.TextMuted
import com.sonicarcanum.pro.ui.theme.TextPrimary

@Composable
fun CharacterSelectScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("GUARDIAN ROSTER", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        GameCatalog.heroes.forEach { hero ->
            val selected = uiState.progress.selectedHeroId == hero.id
            val borderTint = if (selected) Color(hero.accentHex) else LabBorder
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(12.dp))
                    .border(if (selected) 2.dp else 1.dp, borderTint, RoundedCornerShape(12.dp))
                    .clickable { vm.selectHero(hero.id) }
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                HeroAvatar(heroId = hero.id, accentHex = hero.accentHex, size = 56.dp)
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("${hero.name} · ${hero.epithet}", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("HP ${hero.baseHp} · ATK ${hero.baseAtk} · SPD ${hero.baseSpeed}", color = CyanAccent, fontSize = 11.sp)
                    Text(hero.signatureTrait, color = AmberPrimary, fontSize = 11.sp)
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(onClick = { vm.navigate(GameRoute.CLASS_SELECT) }, modifier = Modifier.weight(1f)) {
                Text("CHANGE CLASS", color = CyanAccent, fontSize = 11.sp)
            }
            OutlinedButton(onClick = { vm.navigate(GameRoute.CHARACTER_INFO) }, modifier = Modifier.weight(1f)) {
                Text("HERO DETAILS", color = TextPrimary, fontSize = 11.sp)
            }
        }
    }
}

@Composable
fun ClassSelectScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("COMBAT CLASS", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        HeroClassId.entries.forEach { cls ->
            val selected = uiState.progress.selectedClass == cls
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(12.dp))
                    .border(if (selected) 2.dp else 1.dp, if (selected) AmberPrimary else LabBorder, RoundedCornerShape(12.dp))
                    .clickable { vm.selectClass(cls) }
                    .padding(14.dp),
            ) {
                Text(cls.title, color = if (selected) AmberPrimary else TextPrimary, fontWeight = FontWeight.Bold)
                Text(cls.roleSummary, color = TextMuted, fontSize = 12.sp)
            }
        }
    }
}

@Composable
fun CharacterInfoScreen(uiState: GameUiState, vm: GameViewModel) {
    val hero = GameCatalog.findHero(uiState.progress.selectedHeroId)
    val weapon = GameCatalog.findItem(uiState.progress.equippedWeaponId)
    val armor = GameCatalog.findItem(uiState.progress.equippedArmorId)
    val totalHp = hero.baseHp + uiState.progress.selectedClass.bonusHp + (weapon?.hpBonus ?: 0) + (armor?.hpBonus ?: 0)
    val totalAtk = hero.baseAtk + uiState.progress.selectedClass.bonusAtk + (weapon?.atkBonus ?: 0) + (armor?.atkBonus ?: 0)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("HERO PROFILE & STANCE", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(LabSurface, RoundedCornerShape(12.dp))
                .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            HeroAvatar(heroId = hero.id, accentHex = hero.accentHex, size = 68.dp)
            Spacer(modifier = Modifier.width(12.dp))
            Column {
                val starsLabel = "★".repeat(hero.stars.coerceIn(1, 5))
                Text("${hero.name} $starsLabel", color = TextPrimary, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
                Text("${hero.epithet} · ${uiState.progress.selectedClass.title}", color = CyanAccent, fontSize = 12.sp)
                Text("Power Stats: HP $totalHp · ATK $totalAtk", color = AmberPrimary, fontSize = 12.sp)
            }
        }
        StanceCharacterCanvas(accentHex = hero.accentHex, modifier = Modifier.fillMaxWidth().height(130.dp))
        HeroStatBarsCard(
            speed = hero.speedStat,
            attack = hero.attackStat,
            control = hero.controlStat,
            support = hero.supportStat,
        )
        Text(hero.lore, color = TextMuted, fontSize = 12.sp)
        Text("Signature Trait: ${hero.signatureTrait}", color = EmeraldLock, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            Button(
                onClick = { vm.navigate(GameRoute.EQUIPMENT) },
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
            ) {
                Text("EQUIPMENT", fontWeight = FontWeight.Bold)
            }
            Button(
                onClick = { vm.navigate(GameRoute.SKILLS) },
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = LabBg),
            ) {
                Text("SKILL DECK", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun HeroStatBarsCard(speed: Int, attack: Int, control: Int, support: Int) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface, RoundedCornerShape(10.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(10.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        StatMeterRow("Speed", speed, AmberPrimary)
        StatMeterRow("Attack", attack, Color(0xFFEF4444))
        StatMeterRow("Control", control, CyanAccent)
        StatMeterRow("Support", support, EmeraldLock)
    }
}

@Composable
private fun StatMeterRow(label: String, value: Int, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(label, color = TextMuted, fontSize = 11.sp, modifier = Modifier.width(64.dp))
        LinearProgressIndicator(
            progress = { (value / 100f).coerceIn(0f, 1f) },
            modifier = Modifier.weight(1f).height(7.dp),
            color = color,
            trackColor = LabBg,
        )
        Text("$value", color = color, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
    }
}

@Composable
fun InventoryScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        ScreenTopBar("INVENTORY", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)
        Text("Arcane Battle Elixirs: x${uiState.progress.potionCount}", color = EmeraldLock, fontWeight = FontWeight.Bold)
        val ownedOrPotion = GameCatalog.gearItems.filter {
            it.id in uiState.progress.ownedItemIds || it.slot == EquipSlot.CONSUMABLE
        }
        ownedOrPotion.forEach { item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(10.dp))
                    .border(1.dp, LabBorder, RoundedCornerShape(10.dp))
                    .padding(12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(item.name, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text(item.description, color = TextMuted, fontSize = 11.sp)
                }
                Spacer(modifier = Modifier.width(8.dp))
                OutlinedButton(onClick = { vm.buyOrEquipItem(item.id) }) {
                    val label = if (item.slot == EquipSlot.CONSUMABLE) "+2 (${item.priceGold}G)" else "EQUIP"
                    Text(label, color = AmberPrimary, fontSize = 11.sp)
                }
            }
        }
    }
}

@Composable
fun EquipmentScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        ScreenTopBar("EQUIPMENT & FORGE", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)
        Text(
            text = "Weapon: ${GameCatalog.findItem(uiState.progress.equippedWeaponId)?.name ?: "None"}\n" +
                "Armor: ${GameCatalog.findItem(uiState.progress.equippedArmorId)?.name ?: "None"} · " +
                "Relic: ${GameCatalog.findItem(uiState.progress.equippedRelicId)?.name ?: "None"}",
            color = CyanAccent,
            fontSize = 12.sp,
        )
        GameCatalog.gearItems.forEach { item ->
            val owned = item.id in uiState.progress.ownedItemIds
            val equipped = item.id == uiState.progress.equippedWeaponId ||
                item.id == uiState.progress.equippedArmorId ||
                item.id == uiState.progress.equippedRelicId
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(10.dp))
                    .border(1.dp, if (equipped) EmeraldLock else LabBorder, RoundedCornerShape(10.dp))
                    .padding(12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("${item.slot.name} · ${item.name}", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("+${item.atkBonus} ATK · +${item.hpBonus} HP · ${item.description}", color = TextMuted, fontSize = 11.sp)
                }
                Spacer(modifier = Modifier.width(8.dp))
                Button(
                    onClick = { vm.buyOrEquipItem(item.id) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (equipped) EmeraldLock else AmberPrimary,
                        contentColor = LabBg,
                    ),
                ) {
                    val cta = when {
                        equipped -> "ON"
                        owned -> "EQUIP"
                        else -> "${item.priceGold}G"
                    }
                    Text(cta, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        OutlinedButton(onClick = { vm.navigate(GameRoute.INVENTORY) }, modifier = Modifier.fillMaxWidth()) {
            Text("VIEW OWNED INVENTORY", color = CyanAccent)
        }
    }
}

@Composable
fun SkillsScreen(uiState: GameUiState, vm: GameViewModel) {
    var selectedCategory by remember { mutableStateOf(SkillCategory.ALL) }
    val filtered = GameCatalog.skills.filter {
        selectedCategory == SkillCategory.ALL || it.category == selectedCategory
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        ScreenTopBar("SKILL LIBRARY & DECK", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            SkillRarity.entries.forEach { rarity ->
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .background(LabSurface, RoundedCornerShape(8.dp))
                        .border(1.dp, Color(rarity.colorHex), RoundedCornerShape(8.dp))
                        .padding(vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(rarity.grade, color = Color(rarity.colorHex), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
                    Text(rarity.title, color = TextMuted, fontSize = 9.sp)
                }
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            listOf(SkillCategory.ALL, SkillCategory.MELEE, SkillCategory.RANGED, SkillCategory.CONTROL).forEach { cat ->
                val active = selectedCategory == cat
                OutlinedButton(
                    onClick = { selectedCategory = cat },
                    modifier = Modifier.weight(1f),
                ) {
                    Text(cat.label, color = if (active) AmberPrimary else TextMuted, fontSize = 9.sp)
                }
            }
        }

        Text(
            text = "Race Skill Deck Equipped: ${uiState.progress.equippedSkillDeck.size}/5 (Mystery ? Boxes draw from Deck)",
            color = CyanAccent,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
        )

        filtered.forEach { skill ->
            val level = uiState.progress.skillLevels[skill.id] ?: 0
            val inDeck = skill.id in uiState.progress.equippedSkillDeck
            val cost = if (level == 0) maxOf(200, skill.unlockCostGold) else level * 220
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(10.dp))
                    .border(1.dp, if (inDeck) Color(skill.rarity.colorHex) else LabBorder, RoundedCornerShape(10.dp))
                    .padding(12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "[${skill.rarity.grade}] ${skill.name} (Lv.$level)",
                        color = Color(skill.rarity.colorHex),
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                    )
                    Text("${skill.category.label} · ${skill.description}", color = TextMuted, fontSize = 11.sp)
                    Text("Power ${skill.basePower + level * 25} · CD ${skill.cooldownSec}s", color = CyanAccent, fontSize = 10.sp)
                }
                Spacer(modifier = Modifier.width(6.dp))
                Column(verticalArrangement = Arrangement.spacedBy(4.dp), horizontalAlignment = Alignment.End) {
                    OutlinedButton(onClick = { vm.toggleSkillInDeck(skill.id) }) {
                        val deckText = if (inDeck) "IN DECK" else "EQUIP"
                        val deckTint = if (inDeck) EmeraldLock else TextPrimary
                        Text(deckText, color = deckTint, fontSize = 10.sp)
                    }
                    Button(
                        onClick = { vm.upgradeSkill(skill.id) },
                        colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = LabBg),
                    ) {
                        Text("UP ${cost}G", fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
fun MissionsScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        ScreenTopBar("DAILY MISSIONS", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)
        GameCatalog.missions.forEach { mission ->
            val count = (uiState.progress.missionCounts[mission.id] ?: 0).coerceAtMost(mission.targetCount)
            val claimed = mission.id in uiState.progress.claimedMissions
            val ready = count >= mission.targetCount && !claimed
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(10.dp))
                    .border(1.dp, if (ready) EmeraldLock else LabBorder, RoundedCornerShape(10.dp))
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(mission.title, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("$count/${mission.targetCount}", color = CyanAccent, fontFamily = FontFamily.Monospace)
                }
                Text(mission.description, color = TextMuted, fontSize = 11.sp)
                LinearProgressIndicator(
                    progress = { count.toFloat() / mission.targetCount.coerceAtLeast(1) },
                    modifier = Modifier.fillMaxWidth(),
                    color = if (ready) EmeraldLock else AmberPrimary,
                    trackColor = LabBg,
                )
                Button(
                    onClick = { vm.claimMission(mission.id) },
                    enabled = ready,
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldLock, contentColor = LabBg),
                ) {
                    val label = if (claimed) "CLAIMED" else "CLAIM +${mission.rewardGold}G / +${mission.rewardGems} GEM"
                    Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
fun HubShopCodexOverlay(uiState: GameUiState, vm: GameViewModel) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xDD04060D))
            .safeDrawingPadding()
            .padding(16.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(LabSurface, RoundedCornerShape(14.dp))
                .border(1.dp, CyanAccent, RoundedCornerShape(14.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(
                    text = if (uiState.hubOverlay == HubOverlayTab.SHOP) "ARCANE SHOP" else "SANCTUM CODEX (เข้าเล่มทะเบียน)",
                    color = AmberPrimary,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 15.sp,
                )
                OutlinedButton(onClick = { vm.openHubOverlay(HubOverlayTab.NONE) }) {
                    Text("CLOSE", color = TextPrimary, fontSize = 11.sp)
                }
            }
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (uiState.hubOverlay == HubOverlayTab.SHOP) {
                    GameCatalog.gearItems.filter { it.priceGold > 0 }.forEach { item ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(LabBg, RoundedCornerShape(10.dp))
                                .padding(10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(item.name, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                Text(item.description, color = TextMuted, fontSize = 10.sp)
                            }
                            Button(
                                onClick = { vm.buyOrEquipItem(item.id) },
                                colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
                            ) {
                                Text("${item.priceGold}G", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                } else {
                    GameCatalog.codexEntries.forEach { entry ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(LabBg, RoundedCornerShape(10.dp))
                                .padding(10.dp),
                        ) {
                            Text(
                                text = "${entry.category} · ${entry.title}",
                                color = CyanAccent,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                            )
                            Text(entry.summary, color = TextMuted, fontSize = 11.sp)
                        }
                    }
                }
            }
        }
    }
}
