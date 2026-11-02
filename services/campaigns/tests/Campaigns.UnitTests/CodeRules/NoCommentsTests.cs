using Campaigns.UnitTests.Support;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

namespace Campaigns.UnitTests.CodeRules;

public sealed class NoCommentsTests
{
    private static readonly HashSet<SyntaxKind> CommentKinds =
    [
        SyntaxKind.SingleLineCommentTrivia,
        SyntaxKind.MultiLineCommentTrivia,
        SyntaxKind.SingleLineDocumentationCommentTrivia,
        SyntaxKind.MultiLineDocumentationCommentTrivia,
    ];

    public static TheoryData<string> SourceRoots => new() { "src", "tests" };

    [Theory]
    [MemberData(nameof(SourceRoots))]
    public void Source_files_contain_no_comments(string sourceRoot)
    {
        var root = Path.Combine(RepositoryPaths.CampaignsRootDirectory, sourceRoot);
        var files = CSharpFilesUnder(root);
        files.ShouldNotBeEmpty();

        var violations = files
            .SelectMany(file => CommentsIn(file).Select(location => $"{Path.GetRelativePath(RepositoryPaths.CampaignsRootDirectory, file)}:{location}"))
            .ToList();

        violations.ShouldBeEmpty();
    }

    [Fact]
    public void The_check_detects_every_comment_kind()
    {
        const string source = """
            /// <summary>doc</summary>
            class A
            {
                // line
                /* block */
                /** doc block */
                int b;
            }
            """;

        CommentLines(CSharpSyntaxTree.ParseText(source)).Count.ShouldBe(4);
    }

    private static List<string> CSharpFilesUnder(string root) =>
        Directory.EnumerateFiles(root, "*.cs", SearchOption.AllDirectories)
            .Where(file => !IsBuildOutput(file))
            .ToList();

    private static bool IsBuildOutput(string file)
    {
        var segments = file.Split(Path.DirectorySeparatorChar);
        return segments.Contains("bin") || segments.Contains("obj");
    }

    private static List<int> CommentsIn(string file) =>
        CommentLines(CSharpSyntaxTree.ParseText(File.ReadAllText(file), path: file));

    private static List<int> CommentLines(SyntaxTree tree) =>
        tree.GetRoot()
            .DescendantTrivia(descendIntoTrivia: true)
            .Where(trivia => CommentKinds.Contains(trivia.Kind()))
            .Select(trivia => trivia.GetLocation().GetLineSpan().StartLinePosition.Line + 1)
            .ToList();
}
