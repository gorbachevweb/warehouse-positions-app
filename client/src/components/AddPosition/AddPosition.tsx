import type { FirstPositionHistory, FormsDataEntriesType, PositionCreate } from "@/types";
import "../AddPosition/AddPosition.css"
import { useCallback } from "react";
import { addPosition } from '../../store/slices/positionsSlice';
import type { SyntheticEvent } from "react";
import toast from "react-hot-toast";
import { useAppDispatch } from "@/store/hooks";

function AddPosition() {

    const dispatch = useAppDispatch();

    const handleSubmitAddPosition = useCallback(
        (event: SyntheticEvent<HTMLFormElement>) => {
            event.preventDefault();

            const copyForms = document.querySelectorAll('.add_position_addres');
            const copyFormsData: FormsDataEntriesType[] = Array.from(copyForms).map((element) => {
                const palletInput = element.querySelector('.pallet_addres_input') as HTMLInputElement | null;
                const calculationInput = element.querySelector('.calculation_with_cartoons_input') as HTMLInputElement | null;
                const positionCountInput = element.querySelector('.position_count_input') as HTMLInputElement | null;
                const conditionInput = element.querySelector('.condition_input') as HTMLInputElement | null;
                const productionDateInput = element.querySelector('.production_date_input') as HTMLInputElement | null;
                const manufacturerInput = element.querySelector('.manufacturer_input') as HTMLInputElement | null;
                const commentInput = element.querySelector('.comment_input') as HTMLInputElement | null;

                return {
                    pallet_addres: palletInput?.value ?? '',
                    calculation_with_cartoons: calculationInput?.value ?? '',
                    position_count: positionCountInput?.value ?? '0',
                    condition: conditionInput?.value ?? '',
                    production_date: productionDateInput?.value ?? '',
                    manufacturer: manufacturerInput?.value ?? '',
                    comment: commentInput?.value ?? '',
                };
            });

            const positionNameInput = document.querySelector('.position_name_input') as HTMLInputElement | null;
            const stickerInput = document.querySelector('.sticker_input') as HTMLInputElement | null;
            const stickerKamazInput = document.querySelector('.stickerKamaz_input') as HTMLInputElement | null;
            const amountInput = document.querySelector('.amount_input') as HTMLInputElement | null;
            const arrivalDate = document.querySelector('.arrivalDate_input') as HTMLInputElement | null;
            const positionCommentInput = document.querySelector(
                '.position_comment_input'
            ) as HTMLInputElement | null;

            const positionHistory: FirstPositionHistory[] = [
                {
                    dateOfChange: arrivalDate?.value ?? '0',
                    countOfChange: amountInput?.value ?? '0',
                    client: '',
                },
            ];

            const finalCopyFormsData: PositionCreate = {
                positionName: positionNameInput?.value.trim() ?? '',
                sticker: stickerInput?.value ?? '',
                stickerKamaz: stickerKamazInput?.value ?? '',
                addresses: copyFormsData,
                positionAmount: amountInput?.value ?? '0',
                positionComment: positionCommentInput?.value ?? '',
                positionHistory,
                positionWeight: '?',
            };

            const addPromise = dispatch(addPosition(finalCopyFormsData))
                .unwrap()
                .then((createdPosition) => {
                    console.log('Добавлена позиция:', createdPosition);
                    return createdPosition;
                });

            toast.promise(addPromise, {
                loading: 'Добавление позиции...',
                success: 'Позиция добавлена',
                error: (err: unknown) => {
                    const message =
                        typeof err === 'string' ? err : 'Не удалось добавить позицию';
                    console.error('Ошибка при добавлении позиции:', err);
                    return message;
                },
            });
        },
        [dispatch]
    );


    function handleAddEmptyAddressClick(event: SyntheticEvent) {
        event.preventDefault();

        const addresElement = document.querySelector(".add_position_addres") as HTMLElement;
        const addresElementClone = addresElement.cloneNode(true) as HTMLElement;

        addresElementClone.querySelectorAll('input').forEach((input) => {
            input.value = '';
            input.removeAttribute('id');
        });

        const formElement = document.querySelector(".allForms") as HTMLFormElement;
        formElement.append(addresElementClone);
    }

    function handleRemoveEmptyAddressClick(event: SyntheticEvent) {
        event.preventDefault();

        const addressElements = document.querySelectorAll('.add_position_addres');

        if (addressElements.length <= 1) {
            toast.error('Должен остаться хотя бы один адрес');
            return;
        }

        const lastAddress = addressElements[addressElements.length - 1];
        lastAddress?.remove();
    }

    return (
        <div className="AddPosition">
            <h1 className="title">Добавить позицию</h1>
            <form className="addPositionForm" action="/check" method="post" onSubmit={handleSubmitAddPosition}>
                <div className="position_nameAndSticker">
                    <div className="position_name position_nameAndSticker_element">
                        <label className="position_name_label" htmlFor="position_name">Название позиции:</label>
                        <input className="position_name_input" id="position_name" name="position_name" required list="position_names" autoComplete="off" />
                        <datalist id="position_names"> <option value="Болт" /> <option value="Винт" /> <option value="Гайка" /> </datalist>
                    </div>
                    <div className="sticker position_nameAndSticker_element">
                        <label className="sticker_label" htmlFor="sticker">Ссылка на наклейку:</label>
                        <input className="sticker_input" id="sticker" name="sticker" autoComplete="off" />
                    </div>
                    <div className="stickerKamaz position_nameAndSticker_element">
                        <label className="stickerKamaz_label" htmlFor="stickerKamaz">Ссылка на наклейку для КАМАЗ:</label>
                        <input className="stickerKamaz_input" id="stickerKamaz" name="stickerKamaz" autoComplete="off" />
                    </div>
                    <div className="amount position_nameAndSticker_element">
                        <label className="amount_label" htmlFor="amount">Количество:</label>
                        <input className="amount_input" id="amount" name="amount" required autoComplete="off" />
                    </div>
                    <div className="amount position_nameAndSticker_element">
                        <label className="arrivalDate_label" htmlFor="arrivalDate">Дата первого прихода:</label>
                        <input className="arrivalDate_input" id="arrivalDate" name="arrivalDate" required autoComplete="off" />
                    </div>
                    <div className="comment position_nameAndSticker_element">
                        <label className="comment_label" htmlFor="comment">Комментарий:</label>
                        <input className="comment_input" id="comment" name="comment" autoComplete="off" />
                    </div>
                </div>
                <div className="addresHeader">
                    <h2 className="addresHeaderTitle">Адреса:</h2>
                    <button className="button add_position_addres_button" type="button" onClick={handleAddEmptyAddressClick}>+</button>
                    <button className="button add_position_addres_button" type="button" onClick={handleRemoveEmptyAddressClick}>−</button>
                </div>
                <div className="allForms">
                    <div className="add_position_addres">
                        <div className="add_form_element pallet_addres">
                            <label className="pallet_addres_label" htmlFor="pallet_addres">Адрес палета:</label>
                            <input className="pallet_addres_input" id="pallet_addres" name="pallet_addres" required />
                        </div>
                        <div className="add_form_element calculation_with_cartoons">
                            <label className="calculation_with_cartoons_label" htmlFor="calculation_with_cartoons">Расчет по коробкам:</label>
                            <input className="calculation_with_cartoons_input" id="calculation_with_cartoons" name="calculation_with_cartoons" />
                        </div>
                        <div className="add_form_element position_count">
                            <label className="position_count_label" htmlFor="position_count">Количество на палете:</label>
                            <input className="position_count_input" id="position_count" name="position_count" autoComplete="off" />
                        </div>
                        <div className="add_form_element condition">
                            <label className="condition_label" htmlFor="condition">Брак / Не брак:</label>
                            <input className="condition_input" id="condition" name="condition" list="conditions" autoComplete="off" />
                            <datalist id="conditions"> <option value="не брак" /> <option value="50% брак" /> <option value="100% брак" /> </datalist>
                        </div>
                        <div className="add_form_element production_date">
                            <label className="production_date_label" htmlFor="production_date">Дата изготовления:</label>
                            <input className="production_date_input" id="production_date" name="production_date" />
                        </div>
                        <div className="add_form_element manufacturer">
                            <label className="manufacturer_label" htmlFor="manufacturer">Производитель:</label>
                            <input className="manufacturer_input" id="manufacturer" name="manufacturer" />
                        </div>
                        <div className="add_form_element comment">
                            <label className="comment_label" htmlFor="comment">Комментарий:</label>
                            <input className="comment_input" id="addresComment" name="comment" autoComplete="off" />
                        </div>
                    </div>
                </div>
                <button className="button addPosition_button" type="submit" >Сохранить</button>
            </form>
        </div>
    )
}

export default AddPosition 