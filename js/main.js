import { DEFAULT_BACKGROUND_IMAGE } from './constants.js';
import { setupCustomization } from './customization.js';
import { IngredientGame } from './game.js';
import { mountGameComponents } from './components/gameComponents.js';

function getCssBackgroundUrl(element) {
    const style = window.getComputedStyle(element);
    const backgroundImage = style.backgroundImage || '';
    const match = backgroundImage.match(/url\(["']?(.*?)["']?\)/i);
    return match && match[1] ? match[1] : '';
}

window.addEventListener('load', () => {
    const container = document.getElementById('game-container');
    const cssDefaultBackground = getCssBackgroundUrl(container) || DEFAULT_BACKGROUND_IMAGE;
    const ui = mountGameComponents(container);

    const game = new IngredientGame();
    game.init();

    setupCustomization({
        applyPlayerImage: (img) => game.applyPlayerImage(img),
        restoreDefaultPlayer: () => game.restoreDefaultPlayer(),
        drawInitial: () => game.drawInitial(),
        applyBackgroundImage: (src) => game.setBackground(src),
        avatarUrlInput: ui.avatarUrlInput,
        avatarUploadInput: ui.avatarUploadInput,
        avatarPreview: ui.avatarPreview,
        avatarStatus: ui.avatarStatus,
        backgroundUrlInput: ui.backgroundUrlInput,
        backgroundUploadInput: ui.backgroundUploadInput,
        backgroundPreview: ui.backgroundPreview,
        defaultBackgroundImage: cssDefaultBackground
    });
});
