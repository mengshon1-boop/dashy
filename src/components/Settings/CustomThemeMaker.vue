<template>
  <div :class="`theme-configurator-wrapper ${showingAllVars ? 'showing-all' : ''}`">
    <h3 class="configurator-title">{{ $t('theme-maker.title') }}</h3>
    
    <div v-if="showNewThemeModal" class="modal-overlay" @click.self="cancelNewTheme">
      <div class="modal-content">
        <h4>{{ $t('theme-maker.create-new-theme') }}</h4>
        <input
          v-model="newThemeName"
          class="theme-name-input"
          :placeholder="$t('theme-maker.enter-theme-name')"
          @keyup.enter="createNewTheme"
        />
        <div v-if="newThemeError" class="error-message">{{ newThemeError }}</div>
        <div class="modal-buttons">
          <Button :click="createNewTheme">
            {{ $t('theme-maker.create-button') }}
          </Button>
          <Button :click="cancelNewTheme">
            {{ $t('theme-maker.cancel-button') }}
          </Button>
        </div>
      </div>
    </div>

    <div v-if="showImportModal" class="modal-overlay" @click.self="cancelImport">
      <div class="modal-content import-modal">
        <h4>{{ $t('theme-maker.import-theme') }}</h4>
        <textarea
          v-model="importJsonText"
          class="import-textarea"
          :placeholder="$t('theme-maker.paste-json-here')"
          rows="8"
        />
        <div v-if="importError" class="error-message">{{ importError }}</div>
        <input
          type="file"
          ref="fileInput"
          accept=".json"
          class="file-input"
          @change="handleFileSelect"
        />
        <div class="import-buttons">
          <Button :click="triggerFileInput">
            {{ $t('theme-maker.choose-file') }}
          </Button>
          <Button :click="importFromText">
            {{ $t('theme-maker.import-button') }}
          </Button>
          <Button :click="cancelImport">
            {{ $t('theme-maker.cancel-button') }}
          </Button>
        </div>
      </div>
    </div>

    <div class="color-row-container">
      <div class="color-row" v-for="colorName in Object.keys(customColors)" :key="colorName">
        <label :for="`color-input-${colorName}`" class="color-name">
          {{colorName.replaceAll('-', ' ')}}
        </label>
        <v-swatches
          v-if="isColor(colorName, customColors[colorName])"
          v-model="customColors[colorName]"
          show-fallback
          fallback-input-type="color"
          popover-x="left"
          :swatches="swatches"
          @input="setVariable(colorName, customColors[colorName])"
        >
          <input
            :id="`color-input-${colorName}`"
            slot="trigger"
            :value="customColors[colorName]"
            class="swatch-input form__input__element"
            readonly
            :style="makeSwatchStyles(colorName)"
          />
        </v-swatches>
        <input v-else
          :id="`color-input-${colorName}`"
          v-model="customColors[colorName]"
          :class="`misc-input ${isTextual(colorName, customColors[colorName]) ? 'long-input' : ''}`"
          @input="setVariable(colorName, customColors[colorName])"
        />
      </div>
    </div>
    
    <p @click="showFontVariables" class="action-text-btn show-all-vars-btn">
        {{ $t('theme-maker.change-fonts-button') }}
    </p>
    <p @click="findAllVariableNames" class="action-text-btn show-all-vars-btn">
       {{ $t('theme-maker.show-all-button') }}
    </p>
    
    <div class="export-import-section">
      <p @click="exportToJsonFile" class="action-text-btn">
        {{ $t('theme-maker.export-json-button') }}
      </p>
      <p @click="openImportModal" class="action-text-btn">
        {{ $t('theme-maker.import-button') }}
      </p>
    </div>
    
    <p @click="exportToClipboard" class="action-text-btn">
      {{ $t('theme-maker.export-button') }}
    </p>
    <p @click="openNewThemeModal" class="action-text-btn">
      {{ $t('theme-maker.save-as-new-theme') }}
    </p>
    <p @click="resetAndSave" class="action-text-btn">
       {{ $t('theme-maker.reset-button') }} '{{ themeToEdit }}'
    </p>
    
    <div class="action-buttons">
      <Button :click="saveChanges">
        <SaveIcon /> {{ $t('theme-maker.save-button') }}
      </Button>
      <Button :click="resetUnsavedColors">
        <CancelIcon /> {{ $t('theme-maker.cancel-button') }}
      </Button>
    </div>
  </div>
</template>

<script>
import VSwatches from 'vue-swatches';
import 'vue-swatches/dist/vue-swatches.css';
import StoreKeys from '@/utils/StoreMutations';
import { localStorageKeys, mainCssVars, swatches } from '@/utils/defaults';
import Button from '@/components/FormElements/Button';
import SaveIcon from '@/assets/interface-icons/save-config.svg';
import CancelIcon from '@/assets/interface-icons/config-cancel.svg';
import ThemeHelpers from '@/utils/ThemeHelpers';

export default {
  name: 'ThemeMaker',
  components: {
    VSwatches,
    Button,
    SaveIcon,
    CancelIcon,
  },
  data() {
    return {
      customColors: this.makeInitialData(mainCssVars),
      showingAllVars: false,
      swatches,
      showNewThemeModal: false,
      showImportModal: false,
      newThemeName: '',
      newThemeError: '',
      importJsonText: '',
      importError: '',
    };
  },
  props: {
    themeToEdit: String,
  },
  methods: {
    getCssVariableValue(cssVar) {
      return getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim() || 'inherit';
    },
    setVariable(variable, value) {
      document.documentElement.style.setProperty(`--${variable}`, value);
    },
    saveChanges() {
      const priorSettings = JSON.parse(localStorage[localStorageKeys.CUSTOM_COLORS] || '{}');
      priorSettings[this.themeToEdit] = this.customColors;
      localStorage.setItem(localStorageKeys.CUSTOM_COLORS, JSON.stringify(priorSettings));
      this.$store.commit(StoreKeys.SET_CUSTOM_COLORS, priorSettings);
      this.$toasted.show(this.$t('theme-maker.saved-toast', { theme: this.themeToEdit }));
      this.$emit('closeThemeConfigurator');
    },
    resetUnsavedColors() {
      const variables = Object.keys(this.customColors);
      variables.forEach((variable) => {
        document.documentElement.style.removeProperty(`--${variable}`);
      });
      this.customColors = this.makeInitialData(mainCssVars);
      this.$emit('closeThemeConfigurator');
    },
    resetAndSave() {
      const priorSettings = JSON.parse(localStorage[localStorageKeys.CUSTOM_COLORS] || '{}');
      delete priorSettings[this.themeToEdit];
      localStorage.setItem(localStorageKeys.CUSTOM_COLORS, JSON.stringify(priorSettings));
      this.resetUnsavedColors();
      this.$toasted.show(this.$t('theme-maker.reset-toast', { theme: this.themeToEdit }));
    },
    exportToClipboard() {
      const themeName = this.themeToEdit.replace(/^\w/, c => c.toUpperCase());
      let clipboardText = `// Custom Colors for ${themeName}\n`;
      Object.keys(this.customColors).forEach((customVar) => {
        clipboardText += (`--${customVar}: ${this.customColors[customVar]};\n`);
      });
      navigator.clipboard.writeText(clipboardText);
      this.$toasted.show(this.$t('theme-maker.copied-toast', { theme: themeName }));
    },
    exportToJsonFile() {
      const jsonContent = ThemeHelpers.exportThemeToJson(this.themeToEdit, this.customColors);
      const filename = `${this.themeToEdit}-theme.json`;
      ThemeHelpers.downloadThemeFile(jsonContent, filename);
      this.$toasted.show(this.$t('theme-maker.exported-toast'));
    },
    openImportModal() {
      this.showImportModal = true;
      this.importJsonText = '';
      this.importError = '';
    },
    cancelImport() {
      this.showImportModal = false;
      this.importJsonText = '';
      this.importError = '';
    },
    triggerFileInput() {
      this.$refs.fileInput.click();
    },
    handleFileSelect(event) {
      const file = event.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (e) => {
        this.importJsonText = e.target.result;
      };
      reader.onerror = () => {
        this.importError = this.$t('theme-maker.file-read-error');
      };
      reader.readAsText(file);
    },
    importFromText() {
      this.importError = '';
      
      const result = ThemeHelpers.importThemeFromJson(this.importJsonText);
      
      if (!result.success) {
        this.importError = result.error;
        return;
      }
      
      if (result.type === 'single') {
        this.applyImportedTheme(result.theme);
      } else if (result.type === 'multiple') {
        this.applyImportedThemes(result.themes);
      }
    },
    applyImportedTheme(theme) {
      const { themeName, variables } = theme;
      
      const validation = ThemeHelpers.validateThemeVariables(variables);
      if (!validation.valid) {
        this.importError = validation.errors.join(', ');
        return;
      }
      
      if (ThemeHelpers.isBuiltInTheme(themeName)) {
        const priorSettings = JSON.parse(localStorage[localStorageKeys.CUSTOM_COLORS] || '{}');
        priorSettings[themeName] = variables;
        localStorage.setItem(localStorageKeys.CUSTOM_COLORS, JSON.stringify(priorSettings));
        this.$store.commit(StoreKeys.SET_CUSTOM_COLORS, priorSettings);
      } else {
        const saveResult = ThemeHelpers.saveCustomTheme(themeName, variables);
        if (!saveResult.success) {
          this.importError = saveResult.error;
          return;
        }
      }
      
      this.customColors = { ...variables };
      ThemeHelpers.applyThemeVariables(variables);
      
      this.$emit('themeImported', themeName);
      this.cancelImport();
      this.$toasted.show(this.$t('theme-maker.imported-toast', { theme: themeName }));
    },
    applyImportedThemes(themes) {
      let importedCount = 0;
      let failedCount = 0;
      
      themes.forEach((theme) => {
        const { themeName, variables } = theme;
        
        const validation = ThemeHelpers.validateThemeVariables(variables);
        if (!validation.valid) {
          failedCount++;
          return;
        }
        
        if (ThemeHelpers.isBuiltInTheme(themeName)) {
          const priorSettings = JSON.parse(localStorage[localStorageKeys.CUSTOM_COLORS] || '{}');
          priorSettings[themeName] = variables;
          localStorage.setItem(localStorageKeys.CUSTOM_COLORS, JSON.stringify(priorSettings));
        } else {
          ThemeHelpers.saveCustomTheme(themeName, variables);
        }
        importedCount++;
      });
      
      this.cancelImport();
      
      if (importedCount > 0) {
        this.$toasted.show(this.$t('theme-maker.imported-multiple-toast', { count: importedCount }));
      }
      if (failedCount > 0) {
        this.$toasted.show(this.$t('theme-maker.import-failed-toast', { count: failedCount }));
      }
    },
    openNewThemeModal() {
      this.showNewThemeModal = true;
      this.newThemeName = '';
      this.newThemeError = '';
    },
    cancelNewTheme() {
      this.showNewThemeModal = false;
      this.newThemeName = '';
      this.newThemeError = '';
    },
    createNewTheme() {
      this.newThemeError = '';
      
      const trimmedName = this.newThemeName.trim().toLowerCase().replace(/\s+/g, '-');
      
      if (!ThemeHelpers.isValidThemeName(trimmedName)) {
        this.newThemeError = this.$t('theme-maker.invalid-theme-name');
        return;
      }
      
      if (ThemeHelpers.isBuiltInTheme(trimmedName)) {
        this.newThemeError = this.$t('theme-maker.theme-name-exists');
        return;
      }
      
      const existingThemes = ThemeHelpers.getCustomThemeNames();
      if (existingThemes.includes(trimmedName)) {
        this.newThemeError = this.$t('theme-maker.theme-name-exists');
        return;
      }
      
      const result = ThemeHelpers.saveCustomTheme(trimmedName, this.customColors);
      
      if (!result.success) {
        this.newThemeError = result.error;
        return;
      }
      
      this.$emit('themeCreated', trimmedName);
      this.cancelNewTheme();
      this.$toasted.show(this.$t('theme-maker.theme-created-toast', { theme: trimmedName }));
    },
    makeInitialData(variableArray) {
      const data = {};
      const hasDash = (colorVar) => (/^--/.exec(colorVar));
      const addDash = (colorVar) => (hasDash(colorVar) ? colorVar : `--${colorVar}`);
      const removeDash = (colorVar) => (hasDash(colorVar) ? colorVar.replace('--', '') : colorVar);
      variableArray.forEach((colorName) => {
        data[removeDash(colorName)] = this.getCssVariableValue(addDash(colorName));
      });
      return data;
    },
    showFontVariables() {
      const currentVariables = this.customColors;
      const fonts = ['font-headings', 'font-body', 'font-monospace'];
      const fontVariables = this.makeInitialData(fonts);
      this.customColors = { ...currentVariables, ...fontVariables };
    },
    findAllVariableNames() {
      const availableVariables = Array.from(document.styleSheets)
        .filter(sheet => sheet.href === null || sheet.href.startsWith(window.location.origin))
        .reduce(
          ((acc, sheet) => ([
            ...acc,
            ...Array.from(sheet.cssRules).reduce(
              (def, rule) => (rule.selectorText === ':root' || rule.selectorText === 'html'
                ? [...def, ...Array.from(rule.style).filter(name => name.startsWith('--'))] : def),
              [],
            ),
          ])),
          [],
        );
      this.customColors = this.makeInitialData(availableVariables);
      this.showingAllVars = true;
    },
    getForegroundColor(colorHex) {
      const threeToSix = (hex) => {
        let digit = hex;
        digit = digit.split('').map((item) => (item === '#' ? item : item + item)).join('');
        return digit;
      };
      const hexToRgb = (hex) => {
        let hexCode = hex.slice(0, 7);
        if (hex.startsWith('#') && hex.length === 4) hexCode = threeToSix(hexCode);
        const colorParts = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hexCode);
        if (!colorParts || colorParts.length < 3) return 'black';
        const parse = (index) => parseInt(colorParts[index], 16);
        return colorParts ? { r: parse(1), g: parse(2), b: parse(3) } : null;
      };
      const getLightness = (rgb) => (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
      if (!colorHex.startsWith('#')) return 'white';
      return getLightness(hexToRgb(colorHex.trim())) < 100 ? 'white' : 'black';
    },
    makeSwatchStyles(colorName) {
      const contrastingColor = this.getForegroundColor(this.customColors[colorName]);
      return `background:${this.customColors[colorName]};`
      + `color:${contrastingColor}; border: 1px solid ${contrastingColor}`;
    },
    isColor(variableName, variableValue) {
      if ((/rem|px|%/.exec(variableValue))) return false;
      const nonColorVariables = [
        '--font-headings', '--font-body', '--font-monospace',
        '--curve-factor', '--curve-factor-navbar', '--curve-factor-small',
        '--dimming-factor', '--scroll-bar-width', '--header-height', '--footer-height',
        '--item-group-padding', '--item-shadow', '--item-hover-shadow:', '--item-icon-transform',
        '--item-icon-transform-hover', '--item-group-shadow', '--context-menu-shadow',
        '--settings-container-shadow', '--side-bar-width',
      ];
      if (nonColorVariables.includes(`--${variableName}`)) return false;
      return true;
    },
    isTextual(varName, varValue) {
      return varName.startsWith('font-') || (varValue && varValue.length > 12);
    },
  },
};
</script>

<style lang="scss">
@import '@/styles/style-helpers.scss';

div.theme-configurator-wrapper {
  position: absolute;
  top: 4rem;
  right: 1rem;
  width: 18rem;
  min-height: 12rem;
  max-height: 36rem;
  padding: 0.5rem;
  z-index: 5;
  overflow-y: visible;
  background: var(--config-settings-background);
  color: var(--config-settings-color);
  border-radius: var(--curve-factor);
  box-shadow: 0 8px 10px -2px rgba(0, 0, 0, 0.6), 1px 1px 6px var(--primary);

  h3.configurator-title {
    text-align: center;
    font-weight: normal;
    margin: 0.4rem;
  }

  div.color-row-container {
    max-height: 20rem;
    overflow-y: auto;
    @extend .scroll-bar;
    div.color-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.25rem 0;
      border-bottom: 1px dashed var(--primary);
      label.color-name {
        text-transform: capitalize;
        font-size: 0.85rem;
      }
    }
  }

  input.swatch-input, input.misc-input {
    border: none;
    margin: 0.2rem;
    padding: 0.5rem;
    width: 4rem;
    border-radius: var(--curve-factor);
    font-family: var(--font-monospace);
    color: var(--black);
    font-weight: bold;
    cursor: pointer;
    &:hover {
      box-shadow: inset 0 0 4px 4px #00000033;
    }
    &:active {
      box-shadow: inset 0 0 4px 4px #00000080;
      outline: none;
    }
    &.long-input {
      cursor: text;
      font-style: italic;
      font-weight: 200;
      padding: 0.5rem 0.2rem;
      font-size: 0.75rem;
      width: 9rem;
      &:hover { box-shadow: none; }
    }
  }

  .modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .modal-content {
    background: var(--config-settings-background);
    color: var(--config-settings-color);
    padding: 1.5rem;
    border-radius: var(--curve-factor);
    min-width: 20rem;
    max-width: 30rem;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);

    h4 {
      margin-top: 0;
      text-align: center;
    }

    .theme-name-input, .import-textarea {
      width: 100%;
      padding: 0.75rem;
      margin: 0.5rem 0;
      border: 1px solid var(--primary);
      border-radius: var(--curve-factor);
      background: var(--background);
      color: var(--config-settings-color);
      font-size: 1rem;
    }

    .import-textarea {
      resize: vertical;
      min-height: 10rem;
      font-family: var(--font-monospace);
      font-size: 0.85rem;
    }

    .error-message {
      color: #ff6b6b;
      font-size: 0.85rem;
      margin: 0.5rem 0;
    }

    .modal-buttons, .import-buttons {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1rem;

      button {
        min-width: 5rem;
        padding: 0.5rem 1rem;
      }
    }

    .file-input {
      display: none;
    }
  }

  .export-import-section {
    display: flex;
    justify-content: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
}

p.action-text-btn {
  cursor: pointer;
  margin: 0.5rem auto 0;
  padding: 0.2rem 0.4rem;
  width: fit-content;
  text-align: center;
  text-decoration: underline;
  border-radius: var(--curve-factor);
  border: 1px solid var(--background-darker);
  font-size: 0.85rem;
  &:hover {
    background: var(--background);
    border-color: var(--primary);
    text-decoration: none;
  }
  &:active {
    background: var(--primary);
    color: var(--background);
  }
  &.hide {
    display: none;
  }
}

div.action-buttons {
  display: flex;
  justify-content: center;
  button {
    min-width: 6rem;
    padding: 0.25rem 0.5rem;
    margin: 1rem 0.5rem 0.5rem;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
  }
}

div.theme-configurator-wrapper.showing-all {
  overflow: auto;
  div.color-row-container {
    overflow: auto;
  }
  p.show-all-vars-btn {
    display: none;
  }
}

</style>
