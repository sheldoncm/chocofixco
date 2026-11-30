




























// ===== REFRESH: RETURN TO HOMEPAGE / SCROLL RESTORATION =====
// Browsers may remember the last scroll position after reload.
// history.scrollRestoration = "manual" prevents that behaviour.
// pageshow handles a normal reload and browser back/forward cache.
// We reset only on a page RELOAD, not after placing/editing orders,
// so the customer's automatic scroll to their order still works.

if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
}

window.addEventListener("pageshow", function() {
    const navigationEntries = performance.getEntriesByType("navigation");
    const wasReloaded = navigationEntries.length > 0 &&
        navigationEntries[0].type === "reload";

    if (wasReloaded) {
        window.scrollTo(0, 0);
        requestAnimationFrame(function() {
            window.scrollTo(0, 0);
        });
    }
});









let orders = [];






















let editingIndex = -1;







const orderForm =
    document.getElementById("order-form");

const customerNameInput =
    document.getElementById("customer-name");

const productInput =
    document.getElementById("product");

const quantityInput =
    document.getElementById("quantity");

const collectionDateInput =
    document.getElementById("collection-date");

const decreaseQuantityButton =
    document.getElementById("decrease-quantity");

const increaseQuantityButton =
    document.getElementById("increase-quantity");

const orderList =
    document.getElementById("order-list");












const submitButton =
    document.querySelector(".submit-order-button");


























const menuToggle =
    document.getElementById("menu-toggle");

const navigationLinks =
    document.getElementById("nav-links");




menuToggle.addEventListener("click", function() {




    navigationLinks.classList.toggle("open");





    const menuIsOpen =
        navigationLinks.classList.contains("open");




    menuToggle.setAttribute(
        "aria-expanded",
        menuIsOpen
    );





    if (menuIsOpen === true) {

        menuToggle.setAttribute(
            "aria-label",
            "Close navigation menu"
        );

    }

    else {

        menuToggle.setAttribute(
            "aria-label",
            "Open navigation menu"
        );

    }

});







const mobileNavigationLinks =
    navigationLinks.querySelectorAll("a");

for (const navigationLink of mobileNavigationLinks) {

    navigationLink.addEventListener("click", function() {

        navigationLinks.classList.remove("open");

        menuToggle.setAttribute(
            "aria-expanded",
            "false"
        );

        menuToggle.setAttribute(
            "aria-label",
            "Open navigation menu"
        );

    });

}































const heroSlides = [
    {
        image: "images/chocofixco-products/03_hero.jpg",
        alt: "ChocoFixCo handmade chocolate selection"
    },
    {
        image: "images/chocofixco-products/09_truffles-selection.jpg",
        alt: "ChocoFixCo chocolate truffle selection"
    },
    {
        image: "images/chocofixco-products/10_heart-chocolates.jpg",
        alt: "ChocoFixCo heart shaped chocolates"
    }
];

let currentSlide = 0;

const heroCarouselImage =
    document.getElementById("hero-carousel-image");

const carouselPreviousButton =
    document.getElementById("carousel-previous");

const carouselNextButton =
    document.getElementById("carousel-next");

const carouselDots =
    document.querySelectorAll(".carousel-dot");


function showHeroSlide(slideIndex) {




    if (slideIndex < 0) {
        slideIndex = heroSlides.length - 1;
    }



    if (slideIndex >= heroSlides.length) {
        slideIndex = 0;
    }

    currentSlide = slideIndex;





    heroCarouselImage.src =
        heroSlides[currentSlide].image;

    heroCarouselImage.alt =
        heroSlides[currentSlide].alt;





    for (let index = 0; index < carouselDots.length; index++) {

        if (index === currentSlide) {
            carouselDots[index].classList.add("active");
        }

        else {
            carouselDots[index].classList.remove("active");
        }

    }

}




carouselPreviousButton.addEventListener("click", function() {

    showHeroSlide(currentSlide - 1);

});




carouselNextButton.addEventListener("click", function() {

    showHeroSlide(currentSlide + 1);

});








for (const carouselDot of carouselDots) {

    carouselDot.addEventListener("click", function() {

        const selectedSlide =
            Number(carouselDot.dataset.slide);

        showHeroSlide(selectedSlide);

    });

}




const minimumQuantity = 1;

const maximumQuantity = 10;




function updateQuantityButtons() {

    const currentQuantity =
        Number(quantityInput.value);

    decreaseQuantityButton.disabled =
        currentQuantity === minimumQuantity;

    increaseQuantityButton.disabled =
        currentQuantity === maximumQuantity;

}




decreaseQuantityButton.addEventListener("click", function() {

    let currentQuantity =
        Number(quantityInput.value);

    if (currentQuantity > minimumQuantity) {

        currentQuantity =
            currentQuantity - 1;

        quantityInput.value =
            currentQuantity;

    }

    updateQuantityButtons();

});




increaseQuantityButton.addEventListener("click", function() {

    let currentQuantity =
        Number(quantityInput.value);

    if (currentQuantity < maximumQuantity) {

        currentQuantity =
            currentQuantity + 1;

        quantityInput.value =
            currentQuantity;

    }

    updateQuantityButtons();

});




quantityInput.addEventListener("input", function() {

    let currentQuantity =
        Number(quantityInput.value);

    if (currentQuantity < minimumQuantity) {

        quantityInput.value =
            minimumQuantity;

    }

    if (currentQuantity > maximumQuantity) {

        quantityInput.value =
            maximumQuantity;

    }

    updateQuantityButtons();

});





updateQuantityButtons();




collectionDateInput.addEventListener("click", function() {

    collectionDateInput.showPicker();

});






const today =
    new Date();

const year =
    today.getFullYear();







const month =
    String(today.getMonth() + 1).padStart(2, "0");

const day =
    String(today.getDate()).padStart(2, "0");






const todayDate =
    `${year}-${month}-${day}`;

collectionDateInput.min =
    todayDate;













































const apiFeedback = document.getElementById("api-feedback");
const apiRefreshButton = document.getElementById("api-refresh");
const apiSaveButton = document.getElementById("api-save");








const footerApiConnection = document.getElementById("footer-api-connection");
const footerApiAction = document.getElementById("footer-api-action");
const footerApiResult = document.getElementById("footer-api-result");
const footerApiTime = document.getElementById("footer-api-time");

function updateFooterApiStatus(action, result, state) {
    footerApiAction.textContent = action;
    footerApiResult.textContent = result;
    footerApiConnection.textContent = state;

    footerApiConnection.classList.remove("api-status-ok", "api-status-error");

    if (state === "Connected") {
        footerApiConnection.classList.add("api-status-ok");
    } else if (state === "Error") {
        footerApiConnection.classList.add("api-status-error");
    }

    if (state !== "Loading") {
        const now = new Date();
        footerApiTime.textContent = now.toLocaleTimeString();
        footerApiTime.dateTime = now.toISOString();
    }
}

function showApiFeedback(message, isError = false) {
    apiFeedback.textContent = message;
    apiFeedback.classList.toggle("error", isError);
}

async function getOrders() {
    updateFooterApiStatus("GET", "Loading orders...", "Loading");

    try {
        const { data } = await axios.get(API_ORDERS_URL);
        if (!Array.isArray(data)) {
            throw new Error("Invalid API response");
        }

        // Legacy records are preserved in MongoDB but excluded from
        // this frontend until they use the supported order schema.
        orders = data.filter(order =>
            typeof order.product === "string" &&
            typeof order.collectionDate === "string"
        );

        displayOrders();
        showApiFeedback("GET successful: Orders loaded from MongoDB.");
        updateFooterApiStatus("GET", "Success", "Connected");
    } catch (error) {
        console.error("Could not load orders:", error);
        showApiFeedback("GET failed: Could not load orders.", true);
        updateFooterApiStatus("GET", "Failed", "Error");
        throw error;
    }
}

async function createOrder(order) {
    updateFooterApiStatus("POST", "Creating order...", "Loading");
    try {
        const { data } = await axios.post(API_ORDERS_URL, order);
        updateFooterApiStatus("POST", "Success", "Connected");
        return data;
    } catch (error) {
        updateFooterApiStatus("POST", "Failed", "Error");
        throw error;
    }
}

async function updateOrder(order) {
    if (!order._id) throw new Error("Missing MongoDB order ID");
    updateFooterApiStatus("PUT", "Updating order...", "Loading");

    try {
        const { data } = await axios.put(
            `${API_ORDERS_URL}/${encodeURIComponent(order._id)}`,
            order
        );
        updateFooterApiStatus("PUT", "Success", "Connected");
        return data;
    } catch (error) {
        updateFooterApiStatus("PUT", "Failed", "Error");
        throw error;
    }
}

async function deleteOrder(order) {
    if (!order._id) throw new Error("Missing MongoDB order ID");
    updateFooterApiStatus("DELETE", "Cancelling order...", "Loading");

    try {
        await axios.delete(
            `${API_ORDERS_URL}/${encodeURIComponent(order._id)}`
        );
        updateFooterApiStatus("DELETE", "Success", "Connected");
    } catch (error) {
        updateFooterApiStatus("DELETE", "Failed", "Error");
        throw error;
    }
}

// Retained for the API demonstration button.
// Never overwrite the entire MongoDB orders collection.
async function saveOrders() {
    await getOrders();
}



// ===== DOM MANIPULATION / CRUD READ =====
//
// displayOrders() changes the webpage using the DOM.
//
// Examples below include:
//
// innerHTML
// textContent
// classList.add()
// createElement()
// appendChild()
//
// These satisfy DOM interaction requirements.































// ===== PRODUCT IMAGE LOOKUP / OBJECT =====
// Each product name is matched to an existing local image.
// The fallback covers older orders named simply "Chocolate".
const orderProductImages = {
    "Chocolate Box": "images/chocofixco-products/12_chocolate-box-assorted.jpg",
    "Chocolate Gift Set": "images/chocofixco-products/04_gift-box-brown.jpg",
    "Custom Chocolate Order": "images/chocofixco-products/15_chocolate-mendiants.jpg",
    "Party Pack": "images/chocofixco-products/09_truffles-selection.jpg",
    "Seasonal Box": "images/chocofixco-products/10_heart-chocolates.jpg"
};

function getOrderProductImage(product) {
    return orderProductImages[product] ||
        "images/chocofixco-products/03_hero.jpg";
}

function createOrderCardContent(order) {

    // || is a LOGICAL OPERATOR.
    // It provides a fallback for older saved orders.

    return `
        <h3>${order.customerName}</h3>
        <p>Product: ${order.product}</p>
        <p>Quantity: ${order.quantity}</p>
        <p>Collection Date: ${order.collectionDate}</p>
        <p>Status: <strong>${order.orderStatus || "Order Received"}</strong></p>
        <p>Payment: <strong>${order.paymentStatus || "Pending"}</strong></p>
    `;

}


function setOrderCardContent(element, content) {

    element.innerHTML =
        content;

}































function displayOrders() {



    orderList.innerHTML = "";











    for (let index = 0; index < orders.length; index++) {




        const order =
            orders[index];






        const orderCard =
            document.createElement("div");















        orderCard.classList.add("order-card");















        const orderImage = document.createElement("img");
        orderImage.classList.add("order-product-image");
        orderImage.src = getOrderProductImage(order.product);
        orderImage.alt = "Chocolate product: " + order.product;
        // innerHTML replaces existing children, so set the text FIRST.
        // Then prepend the image so it remains visible above the details.
        setOrderCardContent(
            orderCard,
            createOrderCardContent(order)
        );
        orderCard.prepend(orderImage);

        // ===== ORDER COMPLETION STATUS =====
        // A completed order remains in history and cannot be edited.
        const isCompleted = order.orderStatus === "Completed";




        const editButton =
            document.createElement("button");

        editButton.textContent =
            "Edit Order";




        editButton.classList.add("edit-button");




        editButton.addEventListener("click", function() {





            editingIndex =
                index;





            customerNameInput.value =
                order.customerName;

            productInput.value =
                order.product;

            quantityInput.value =
                order.quantity;

            collectionDateInput.value =
                order.collectionDate;



            updateQuantityButtons();




            submitButton.textContent =
                "Update Order";







            orderForm.scrollIntoView({

                behavior: "smooth",

                block: "start"

            });

        });




        if (!isCompleted) {
            orderCard.appendChild(editButton);
        }




        const deleteButton =
            document.createElement("button");

        deleteButton.textContent =
            "Cancel Order";




        deleteButton.classList.add("delete-button");




        deleteButton.addEventListener("click", async function() {




            const customerConfirmed =
                await askCancelConfirmation();

            if (customerConfirmed === false) {
                return;
            }






            // The database record is removed only after DELETE succeeds.





            try {

                await deleteOrder(order);
                orders.splice(index, 1);
                displayOrders();
                showApiFeedback("PUT successful: Order cancelled in MongoDB.");
                showOrderNotification("Your order has been cancelled.");

            }

            catch (error) {

                console.error(
                    "Could not delete order:",
                    error
                );
                showApiFeedback("PUT failed: Order cancellation was not saved.", true);





                await getOrders();

            }

        });




        if (!isCompleted) {
            orderCard.appendChild(deleteButton);



            const completeButton = document.createElement("button");
            completeButton.textContent = "Confirm Collection";
            completeButton.classList.add("complete-button");

            completeButton.addEventListener("click", async function() {



                const confirmed = await askCollectionConfirmation();
                if (!confirmed) {
                    return;
                }

                completeButton.disabled = true;
                const completedOrder = { ...order, orderStatus: "Completed" };

                try {
                    orders[index] = await updateOrder(completedOrder);
                    displayOrders();
                    showApiFeedback("PUT successful: Collection confirmed in MongoDB.");
                } catch (error) {
                    console.error("Could not complete order:", error);
                    showApiFeedback("PUT failed: Order completion was not saved.", true);
                    await getOrders();
                }
            });

            orderCard.appendChild(completeButton);
        } else {
            const completedLabel = document.createElement("p");
            completedLabel.classList.add("completed-label");
            completedLabel.textContent = "✓ Collection confirmed";
            orderCard.appendChild(completedLabel);
        }




        orderList.appendChild(orderCard);

    }




    if (orders.length === 0) {

        orderList.innerHTML =
            "<p>No orders yet.</p>";

    }

}











const productOrderLinks =
    document.querySelectorAll(".product-order-link");

for (const productOrderLink of productOrderLinks) {

    productOrderLink.addEventListener("click", function() {

        productInput.value =
            productOrderLink.dataset.product;

    });

}





















let orderNotificationTimer;

function showOrderNotification(message) {
    let notification = document.getElementById("order-notification");
    if (!notification) {
        notification = document.createElement("div");
        notification.id = "order-notification";
        notification.className = "order-notification";
        notification.setAttribute("role", "status");
        notification.setAttribute("aria-live", "polite");
        document.body.appendChild(notification);
    }
    clearTimeout(orderNotificationTimer);
    notification.textContent = message;
    notification.classList.add("visible");
    orderNotificationTimer = setTimeout(function() {
        notification.classList.remove("visible");
    }, 4500);
}

orderForm.addEventListener("submit", async function(event) {





    event.preventDefault();




    const customerName =
        customerNameInput.value;

    const product =
        productInput.value;

    const quantity =
        Number(quantityInput.value);

    const collectionDate =
        collectionDateInput.value;














    let orderStatus =
        "Order Received";

    let paymentStatus =
        "Pending";


    // When editing, keep the existing status values.
    // || is a LOGICAL OPERATOR and provides a fallback.

    if (editingIndex !== -1) {

        orderStatus =
            orders[editingIndex].orderStatus || "Order Received";

        paymentStatus =
            orders[editingIndex].paymentStatus || "Pending";

    }


    const order = {

        customerName: customerName,

        product: product,

        quantity: quantity,

        collectionDate: collectionDate,

        orderStatus: orderStatus,

        paymentStatus: paymentStatus

    };














    const wasEditing = editingIndex !== -1;
    const targetOrderIndex = wasEditing ? editingIndex : orders.length;



    if (editingIndex === -1) {





    }




    else {

        order._id = orders[editingIndex]._id;
        order.createdAt = orders[editingIndex].createdAt;

        editingIndex =
            -1;




        submitButton.textContent =
            "Place Order";

    }


    try {






        if (wasEditing) {
            orders[targetOrderIndex] = await updateOrder(order);
        } else {
            orders.push(await createOrder(order));
        }



        displayOrders();




        orderForm.reset();

        updateQuantityButtons();
        showApiFeedback("PUT successful: Order saved to MongoDB.");







        if (wasEditing) {
            showOrderNotification("Your order has been updated successfully.");
        } else {
            showOrderNotification("Your order has been placed successfully.");
        }

        const displayedCards = orderList.querySelectorAll(".order-card");
        const savedCard = displayedCards[targetOrderIndex];

        if (savedCard) {
            savedCard.classList.add("recently-updated");
            savedCard.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
            setTimeout(function() {
                savedCard.classList.remove("recently-updated");
            }, 4500);
        }

    }

    catch (error) {

        console.error(
            "Could not save order:",
            error
        );
        showApiFeedback("PUT failed: Order was not saved.", true);

        await getOrders();

    }

});





















// ===== CUSTOM COLLECTION MODAL / EVENTS / PROMISE =====
// Q: Why not use confirm()?
// A: The HTML <dialog> allows a branded, accessible popup.
// Q: What does showModal() do?
// A: It opens the dialog above the page.
// Q: Why a Promise?
// A: It lets the click handler await the customer's choice.
// The dialog close event resolves true for confirm,
// and false for Not Yet or the Escape key.

const collectionDialog = document.getElementById("collection-dialog");

function askCollectionConfirmation() {
    return new Promise(function(resolve) {
        collectionDialog.returnValue = "";
        collectionDialog.addEventListener("close", function() {
            resolve(collectionDialog.returnValue === "confirm");
        }, { once: true });
        collectionDialog.showModal();
    });
}

// ===== CANCEL ORDER MODAL / ASYNC EVENT / PROMISE =====
// showModal() opens a branded dialog.
// The close event returns true only for Yes, Cancel Order.
// Escape and Keep My Order both return false.
const cancelDialog = document.getElementById("cancel-dialog");

function askCancelConfirmation() {
    return new Promise(function(resolve) {
        cancelDialog.returnValue = "";
        cancelDialog.addEventListener("close", function() {
            resolve(cancelDialog.returnValue === "confirm");
        }, { once: true });
        cancelDialog.showModal();
    });
}






apiRefreshButton.addEventListener("click", async function() {
    apiRefreshButton.disabled = true;
    showApiFeedback("GET in progress...");
    try {
        await getOrders();
    } finally {
        apiRefreshButton.disabled = false;
    }
});

apiSaveButton.addEventListener("click", async function() {
    apiSaveButton.disabled = true;
    showApiFeedback("Synchronising orders...");
    try {
        await saveOrders();
    } catch (error) {
        console.error("Could not save orders:", error);
        showApiFeedback("GET failed: Could not refresh orders.", true);
    } finally {
        apiSaveButton.disabled = false;
    }
});










getOrders();
