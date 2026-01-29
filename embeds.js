function loadTwitterScript(callback) {
    if (typeof twttr !== 'undefined' && twttr.widgets) {
        callback();
        return;
    }
    const script = document.createElement('script');
    script.src = 'https://platform.twitter.com/widgets.js';
    script.async = true;
    script.onload = callback;
    script.onerror = () => console.error('Failed to load Twitter script.');
    document.head.appendChild(script);
}

// FIXED: Now takes a container argument and doesn't use .html()
function embedTweets($container) {
    // Regex to find the ID from a Twitter/X URL
    const idRegex = /\/(?:twitter|x)\.com\/(?:#!\/)?\w+\/status(?:es)?\/(\d+)/;

    // Find all links that haven't been processed yet within THIS container only
    $container.find('a').each(function() {
        const $link = $(this);
        const href = $link.attr('href') || '';
        const match = href.match(idRegex);

        if (match && match[1]) {
            const tweetId = match[1];
            
            // Create the placeholder element
            const $placeholder = $('<div class="tweet-placeholder" data-processed="false"></div>');
            $placeholder.attr('data-tweet-id', tweetId);

            // Replace the link with the placeholder (DOM-safe, doesn't break NodeBB)
            $link.replaceWith($placeholder);

            // Trigger the Twitter widget
            twttr.widgets.createTweet(tweetId, $placeholder[0], {
                conversation: 'none'
            }).then(function() {
                $placeholder.attr("data-processed", "true");
            }).catch(function(error) {
                console.error('Error embedding tweet ID ' + tweetId, error);
            });
        }
    });
}

// FIXED: Now uses the passed container scope
function updateTwitterLinks($container) {
    // Only look at posts inside the current scope
    $container.find('li[component="post"] p, p').each(function() {
        const $p = $(this);
        const link = $p.find('a');
        const usernameEm = $p.find('em');

        if (link.length && usernameEm.length) {
            const username = usernameEm.text().replace(/_/g, '\\_');
            const textAfterEm = $p.text().trim();
            const tweetIdMatch = textAfterEm.match(/status\/(\d+)/);

            if (tweetIdMatch) {
                const tweetId = tweetIdMatch[1];
                const newUrl = `https://x.com/${username}/status/${tweetId}`;

                link.attr('href', newUrl).text(newUrl);
                usernameEm.replaceWith(`_${username}_`);
                
                // Remove trailing text nodes without nuking the whole <p>
                $p.contents().filter(function() {
                    return this.nodeType === 3 && this.nodeValue.includes('status/');
                }).remove();
            }
        }
    });
}

$(window).on('action:ajaxify.end action:posts.loaded action:posts.edited action:chat.loaded', function(ev, data) {
    let $scope;

    if (ev.type === 'action:posts.edited' && data.post) {
        $scope = $(`[component="post"][data-pid="${data.post.pid}"]`);
    } else if (data && data.posts && data.posts.length) {
        $scope = $(data.posts.map(p => `[component="post"][data-pid="${p.pid}"]`).join(','));
    } else {
        $scope = $('[component="topic"]');
    }

    if ($scope.length) {
        // Pass the $scope to the functions so they know WHERE to work
        updateTwitterLinks($scope);
        loadTwitterScript(() => embedTweets($scope));
    }
});
