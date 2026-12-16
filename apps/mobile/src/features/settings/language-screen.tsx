import { StyleSheet } from "react-native";

import { Icon } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { languages, setLanguage, useLanguage, useT } from "@/lib/i18n";

import { LanguageFlag } from "./components/language-flag";
import { SettingsPage } from "./components/settings-page";

// Picking a language applies it at once, so there is nothing to save or confirm. The
// names are in their own language, so each stays readable whichever one is in use.
export function LanguageScreen() {
  const colors = useColors();
  const t = useT();
  const current = useLanguage();

  return (
    <SettingsPage>
      <ListGroup>
        {languages.map((language, index) => {
          const selected = language.code === current;
          return (
            <ListRow
              key={language.code}
              first={index === 0}
              showChevron={false}
              leading={<LanguageFlag flag={language.flag} />}
              title={language.name}
              accessibilityLabel={
                selected ? t("language.selected", { name: language.name }) : language.name
              }
              trailing={
                selected ? <Icon name="check" color={colors.brandDeep} size={20} /> : undefined
              }
              onPress={() => void setLanguage(language.code)}
            />
          );
        })}
      </ListGroup>

      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {t("language.hint")}
      </Text>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  note: {
    marginLeft: 4,
    fontSize: 13,
    lineHeight: 18,
  },
});
