import { type KeyboardEvent, useState } from 'react';
import { ComboBox, Input, ListBox, ListBoxItem, Popover, Separator } from 'react-aria-components';
import { useTranslation } from 'react-i18next';

import type { RecipeSummary } from '../../shared/recipe.ts';
import { PlusIcon, TextLinesIcon } from '../components/icons.tsx';
import {
  optionClass,
  RecipeOption,
  suggestionsPopoverClass,
  useMenuFollowsInput,
  useRecipeSuggestions,
} from './RecipeSearch.tsx';

const textKey = 'add-as-text';

/**
 * A field that adds an entry. It suggests matching recipes, and Enter adds the
 * typed text without a recipe link. With `onClose`, the field closes when it
 * loses focus, and on Escape when no suggestions show.
 */
export function AddEntryField(props: {
  label: string;
  onAddRecipe: (recipe: RecipeSummary) => void;
  onAddText: (text: string) => void;
  /** Makes the field as tall as an entry in the week panel. */
  compact?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  onClose?: () => void;
}) {
  const { label, onAddRecipe, onAddText, compact, placeholder, autoFocus, onClose } = props;
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const matches = useRecipeSuggestions(input);

  const addText = () => {
    const text = input.trim();
    if (text) onAddText(text);
    setInput('');
  };

  return (
    <ComboBox
      aria-label={label}
      inputValue={input}
      onInputChange={setInput}
      selectedKey={null}
      onSelectionChange={(key) => {
        if (key === null) return;
        const recipe = matches.find((r) => r.id === key);
        if (recipe) {
          onAddRecipe(recipe);
          setInput('');
        } else if (key === textKey) addText();
      }}
      allowsCustomValue
      allowsEmptyCollection={false}
      menuTrigger="input"
      onBlur={onClose}
      className="relative"
    >
      <EntryInput
        matchCount={matches.length}
        onEnter={addText}
        onEscape={onClose}
        compact={compact}
        placeholder={placeholder}
        autoFocus={autoFocus}
      />
      <Popover placement="bottom start" className={suggestionsPopoverClass}>
        <ListBox
          aria-label={t('weekEdit.suggestions')}
          className="flex flex-col gap-0.5 outline-none"
        >
          {matches.map((recipe) => (
            <RecipeOption key={recipe.id} recipe={recipe} />
          ))}
          {matches.length > 0 && <Separator className="mx-1.5 my-1 h-px border-0 bg-line-soft" />}
          {input.trim() && (
            <ListBoxItem id={textKey} textValue={input} className={optionClass}>
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-[9px] border-[1.5px] border-dashed border-dashed-line text-faint"
              >
                <TextLinesIcon size={16} />
              </span>
              <span className="truncate">
                {t('weekEdit.addText')} <strong className="font-semibold">“{input.trim()}”</strong>
              </span>
              <span className="text-[13px] text-muted">Enter</span>
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

/**
 * The input of the field. Enter adds the typed text unless the user moved to a
 * suggestion. Escape calls `onEscape` when no suggestions show.
 */
function EntryInput(props: {
  matchCount: number;
  onEnter: () => void;
  onEscape?: () => void;
  compact?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { matchCount, onEnter, onEscape, compact, placeholder, autoFocus } = props;
  const { t } = useTranslation();
  const state = useMenuFollowsInput(matchCount);
  const onKeyDownCapture = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && state?.selectionManager.focusedKey == null) {
      e.preventDefault();
      e.stopPropagation();
      state?.close();
      onEnter();
    } else if (e.key === 'Escape' && onEscape && !state?.isOpen) {
      e.preventDefault();
      e.stopPropagation();
      onEscape();
    }
  };

  return (
    <div onKeyDownCapture={onKeyDownCapture} className="relative">
      <PlusIcon
        className={`pointer-events-none absolute left-3.5 text-faint ${compact ? 'top-3' : 'top-3.25'}`}
      />
      {/* Without the hint, Android shows a Next key that moves to the next field without Enter. */}
      <Input
        enterKeyHint="enter"
        placeholder={placeholder ?? t('weekEdit.addPlaceholder')}
        autoFocus={autoFocus}
        className={`${compact ? 'min-h-10.5 py-2' : 'min-h-11 py-2.25'} w-full rounded-xl border border-dashed border-field bg-field-soft pr-3.5 pl-10 text-base text-ink focus:border-accent focus:border-solid focus:outline-2 focus:outline-offset-1 focus:outline-accent`}
      />
    </div>
  );
}
